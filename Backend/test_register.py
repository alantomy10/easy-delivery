import requests
import json

payload = {
    'name': 'test',
    'phone': '8999999999',
    'email': 'testing@gmail.com',
    'password': 'Test@123',
    'address': 'home',
    'gender': 'Male',
    'license_image_url': 'base64_demo' * 500000 # ~5.5MB string
}

r = requests.post('http://127.0.0.1:8000/api/register', json=payload)
print(r.status_code)
print(r.text[:200])
