import smtplib
import os
from email.message import EmailMessage
from dotenv import load_dotenv

load_dotenv()

def send_otp_email(to_email: str, name: str, otp: str):
    """
    Sends a 6-digit OTP code to the provided email using Google SMTP.
    """
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if not smtp_email or not smtp_password:
        print("[WARNING] SMTP_EMAIL or SMTP_PASSWORD not set. Printing OTP to console instead.")
        print(f"=========================================")
        print(f" OTP FOR {to_email} IS: {otp}")
        print(f"=========================================")
        return True

    msg = EmailMessage()
    msg.set_content(
        f"Hi {name},\n\n"
        f"Welcome to EasyDelivery! Your agent registration code is: {otp}\n\n"
        f"Enter this code in the app to complete your account setup.\n\n"
        f"Thanks,\nEasyDelivery Team"
    )

    msg['Subject'] = f"{otp} is your EasyDelivery verification code"
    msg['From'] = f"EasyDelivery <{smtp_email}>"
    msg['To'] = to_email

    try:
        # Connect to Google's incredibly reliable SMTP server
        server = smtplib.SMTP_SSL('smtp.gmail.com', 465)
        server.login(smtp_email, smtp_password)
        server.send_message(msg)
        server.quit()
        return True
    except Exception as e:
        print(f"[ERROR] Failed to send email to {to_email}: {e}")
        return False


def send_password_reset_email(to_email: str, otp: str):
    """Sends a password reset OTP to the provided email."""
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_PASSWORD")

    if not smtp_email or not smtp_password:
        print(f"=========================================" )
        print(f" PASSWORD RESET OTP FOR {to_email}: {otp}")
        print(f"=========================================")
        return True

    msg = EmailMessage()
    msg.set_content(
        f"Hi,\n\n"
        f"We received a request to reset your EasyDelivery password.\n\n"
        f"Your password reset code is: {otp}\n\n"
        f"This code expires in 10 minutes. If you didn't request this, ignore this email.\n\n"
        f"Thanks,\nEasyDelivery Team"
    )
    msg['Subject'] = f"{otp} — EasyDelivery Password Reset"
    msg['From'] = f"EasyDelivery <{smtp_email}>"
    msg['To'] = to_email

    try:
        server = smtplib.SMTP_SSL('smtp.gmail.com', 465)
        server.login(smtp_email, smtp_password)
        server.send_message(msg)
        server.quit()
        return True
    except Exception as e:
        print(f"[ERROR] Failed to send password reset email to {to_email}: {e}")
        return False
