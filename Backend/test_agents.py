import urllib.request
import json
import urllib.error

urls = [
    "http://localhost:8000/api/agents",
    "http://localhost:8000/api/agents/pending-approval"
]

for url in urls:
    print(f"Testing {url}")
    try:
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req) as response:
            print("Status:", response.status)
            body = response.read().decode('utf-8')
            print("Body:", body[:500])
    except urllib.error.HTTPError as e:
        print("HTTPError:", e.code)
        print("Body:", e.read().decode('utf-8')[:500])
    except Exception as e:
        print("Error:", str(e))
    print("-" * 50)
