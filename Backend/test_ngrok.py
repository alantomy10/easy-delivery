import urllib.request
import json
import urllib.error

url = "https://revolving-celine-masonically.ngrok-free.dev/api/login"
data = json.dumps({"email": "alantomy1090@gmail.com", "password": "password123"}).encode('utf-8')
headers = {'Content-Type': 'application/json'}

req = urllib.request.Request(url, data=data, headers=headers, method='POST')

try:
    with urllib.request.urlopen(req) as response:
        print("Status:", response.status)
        print("Body:", response.read().decode('utf-8')[:200])
except urllib.error.HTTPError as e:
    print("HTTPError:", e.code)
    print("Body:", e.read().decode('utf-8')[:200])
except Exception as e:
    print("Error:", str(e))
