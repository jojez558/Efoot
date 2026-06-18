import requests
from io import BytesIO

LOGIN_URL = "http://127.0.0.1:3000/api/admin/login"
GALLERY_URL = "http://127.0.0.1:3000/api/gallery"
PASSWORD = "@jojez057"

login = requests.post(LOGIN_URL, json={"password": PASSWORD})
print("login", login.status_code, login.text)
if login.status_code != 200:
    raise SystemExit("Login failed")

token = login.json()["token"]
files = {
    "image": ("test.png", BytesIO(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\x0aIDATx\x9cc\xf8\x00\x01\x00\x05\x01\x02\xa2\xf6:\x00\x00\x00\x00IEND\xaeB`\x82"), "image/png")
}
headers = {"Authorization": f"Bearer {token}"}
upload = requests.post(GALLERY_URL, files=files, headers=headers)
print("upload", upload.status_code, upload.text)
