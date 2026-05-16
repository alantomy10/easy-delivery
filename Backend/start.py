"""
EasyDelivery — One-command launcher
====================================
Run this instead of `uvicorn main:app`:
    python start.py

What it does:
  1. Starts ngrok on port 8000
  2. Captures the tunnel URL via the local ngrok API
  3. Automatically writes EXPO_PUBLIC_API_URL to MobileApp/.env
  4. Starts the FastAPI backend (uvicorn)

The mobile app then reads the URL from .env — no manual editing ever needed.
"""

import subprocess
import sys
import os
import re
import time
import threading
import pathlib

# ── Config ────────────────────────────────────────────────────────────────────
PORT = 8000

# Paths (relative to this script's location)
ROOT_DIR   = pathlib.Path(__file__).parent
MOBILE_ENV = ROOT_DIR.parent / "MobileApp" / ".env"

# ── Helpers ───────────────────────────────────────────────────────────────────

def update_mobile_env(tunnel_url: str):
    """Write / update EXPO_PUBLIC_API_URL in MobileApp/.env"""
    api_url = f"{tunnel_url}/api"

    if MOBILE_ENV.exists():
        content = MOBILE_ENV.read_text(encoding="utf-8")
        # Replace existing entry
        if "EXPO_PUBLIC_API_URL" in content:
            content = re.sub(
                r'EXPO_PUBLIC_API_URL=.*',
                f'EXPO_PUBLIC_API_URL={api_url}',
                content
            )
        else:
            content = content.rstrip("\n") + f"\nEXPO_PUBLIC_API_URL={api_url}\n"
    else:
        content = f"EXPO_PUBLIC_API_URL={api_url}\n"

    MOBILE_ENV.write_text(content, encoding="utf-8")
    print(f"MobileApp/.env updated  ->  {api_url}")


import json
import urllib.request
import urllib.error

def start_ngrok() -> str | None:
    """
    Start `ngrok http 8000` and return the tunnel URL using the local ngrok API.
    """
    print(f"Starting ngrok on port {PORT}...")
    try:
        proc = subprocess.Popen(
            "ngrok http " + str(PORT),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            shell=True,
        )
        
        # Start a thread to print ngrok output to console for debugging
        def print_output():
            for line in proc.stdout:
                print(f"   [ngrok] {line.strip()}")
        threading.Thread(target=print_output, daemon=True).start()

    except FileNotFoundError:
        print("Error: ngrok not found.")
        print("       Make sure ngrok is installed and in your PATH.")
        return None

    # Wait for ngrok to spin up and register the tunnel
    print("Waiting for ngrok tunnel to initialize...")
    time.sleep(3)
    
    # Query ngrok's local API to get the public URL
    for _ in range(5):
        try:
            req = urllib.request.Request("http://127.0.0.1:4040/api/tunnels")
            with urllib.request.urlopen(req) as response:
                data = json.loads(response.read().decode())
                tunnels = data.get("tunnels", [])
                for t in tunnels:
                    # Prefer the HTTPS tunnel
                    if t.get("public_url", "").startswith("https"):
                        url = t["public_url"]
                        print(f"Tunnel URL: {url}")
                        return url
        except urllib.error.URLError:
            time.sleep(2)
            
    print("Error: Could not detect ngrok URL from local API (http://127.0.0.1:4040).")
    return None

# ── Main ─────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 55)
    print("  EasyDelivery Backend Launcher")
    print("=" * 55)

    # 1. Start tunnel & grab URL
    tunnel_url = start_ngrok()
    if tunnel_url:
        # 2. Patch MobileApp/.env
        update_mobile_env(tunnel_url)
    else:
        print("Warning: Proceeding without tunnel URL update.")

    # 3. Give the tunnel a moment to stabilise
    time.sleep(1)

    print("\nStarting FastAPI backend on port 8000...\n")
    print("=" * 55)

    # 4. Start uvicorn (replaces this process — Ctrl+C stops everything)
    os.chdir(ROOT_DIR)
    subprocess.run(
        [sys.executable, "-m", "uvicorn", "main:app",
         "--host", "0.0.0.0", "--port", str(PORT), "--reload"],
    )
