from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db
from auth_utils import verify_password, create_access_token, pwd_context

router = APIRouter(prefix="/api", tags=["auth"])


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    token: str
    user_id: int
    name: str
    role: str
    agent_id: int | None = None


@router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest):
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM users WHERE email = ? OR phone = ?", (req.email, req.email))
    user = cursor.fetchone()

    if not user or not verify_password(req.password, user["password_hash"]):
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Check if agent account is approved
    if user["role"] == "agent" and not user["is_approved"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Your account is pending approval. Please wait for a manager to approve your registration.")

    # If user is an agent, get agent_id
    agent_id = None
    if user["role"] == "agent":
        cursor.execute("SELECT agent_id FROM agents WHERE user_id = ?", (user["user_id"],))
        agent = cursor.fetchone()
        if agent:
            agent_id = agent["agent_id"]

    conn.close()

    token = create_access_token({
        "sub": str(user["user_id"]),
        "role": user["role"],
        "name": user["name"],
        "agent_id": agent_id,
    })

    return LoginResponse(
        token=token,
        user_id=user["user_id"],
        name=user["name"],
        role=user["role"],
        agent_id=agent_id,
    )


# In-memory store for pending OTP verifications (In production use Redis)
pending_registrations = {}

class RegisterRequest(BaseModel):
    name: str
    phone: str
    email: str
    password: str
    zone_id: int | None = None
    address: str | None = None
    gender: str | None = None
    license_image_url: str | None = None

class VerifyOTPRequest(BaseModel):
    email: str
    otp: str

@router.post("/register")
def register_agent(req: RegisterRequest):
    conn = get_db()
    cursor = conn.cursor()

    # Check if email already used inside actual db
    cursor.execute("SELECT * FROM users WHERE email = ?", (req.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Email is already registered")
    conn.close()

    # Generate 6-digit OTP
    import random
    otp = str(random.randint(100000, 999999))

    # Temporarily store details in RAM
    pending_registrations[req.email] = {
        "details": req.model_dump(),
        "otp": otp
    }

    # Dispatch Email via Google SMTP
    from utils.email import send_otp_email
    email_sent = send_otp_email(req.email, req.name, otp)
    
    if not email_sent:
        # Failsafe if their local env is misconfigured
        return {"message": "OTP printed to server console (SMTP not configured)."}

    return {"message": f"OTP successfully sent to {req.email}"}


@router.post("/verify-otp")
def verify_otp(req: VerifyOTPRequest):
    if req.email not in pending_registrations:
        raise HTTPException(status_code=400, detail="No pending registration found for this email")

    pending = pending_registrations[req.email]

    if pending["otp"] != req.otp:
        raise HTTPException(status_code=400, detail="Incorrect OTP")

    # OTP is correct. Move data from RAM to SQLite permanently.
    agent_data = pending["details"]

    conn = get_db()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """INSERT INTO users (name, email, phone, password_hash, role, zone_id, address, gender, license_image_url, is_approved)
               VALUES (?, ?, ?, ?, 'agent', ?, ?, ?, ?, 0)""",
            (agent_data["name"], agent_data["email"], agent_data["phone"], pwd_context.hash(agent_data["password"]),
             agent_data.get("zone_id"), agent_data.get("address"), agent_data.get("gender"), agent_data.get("license_image_url")),
        )
        user_id = cursor.lastrowid

        cursor.execute(
            "INSERT INTO agents (user_id, name, phone, zone_id) VALUES (?, ?, ?, ?)",
            (user_id, agent_data["name"], agent_data["phone"], agent_data.get("zone_id")),
        )
        conn.commit()
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=400, detail="Failed to create account")

    conn.close()

    # Clear RAM
    pending_registrations.pop(req.email, None)

    # Return success message instead of auto-login (account needs approval)
    return {"message": "Registration successful! Your account is pending approval. You will be able to login once a manager approves your application."}


# ── In-memory store for password reset OTPs ───────────────────────────────────
pending_resets: dict = {}  # { email: { otp: str, expires_at: float } }


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest):
    import random, time
    from utils.email import send_password_reset_email

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (req.email,))
    user = cursor.fetchone()
    conn.close()

    # Always return the same generic message to prevent email enumeration
    if not user:
        return {"message": "If that email exists, a reset code has been sent."}

    otp = str(random.randint(100000, 999999))
    pending_resets[req.email] = {
        "otp": otp,
        "expires_at": time.time() + 600,  # 10 minutes
    }

    send_password_reset_email(req.email, otp)
    return {"message": "If that email exists, a reset code has been sent."}


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest):
    import time

    reset = pending_resets.get(req.email)
    if not reset:
        raise HTTPException(status_code=400, detail="No reset request found. Please request a new code.")

    if time.time() > reset["expires_at"]:
        pending_resets.pop(req.email, None)
        raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new one.")

    if reset["otp"] != req.otp:
        raise HTTPException(status_code=400, detail="Incorrect reset code.")

    if not req.new_password or len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE users SET password_hash = ? WHERE email = ?",
        (pwd_context.hash(req.new_password), req.email),
    )
    conn.commit()
    conn.close()

    pending_resets.pop(req.email, None)
    return {"message": "Password reset successfully. You can now log in."}
