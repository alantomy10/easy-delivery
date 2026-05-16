import sqlite3
from passlib.context import CryptContext
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def run():
    try:
        conn = sqlite3.connect('D:/EasyDelivery-Updated/Backend/easydelivery.db')
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users WHERE email = 'alantomy1090@gmail.com' OR phone = 'alantomy1090@gmail.com'")
        user = cursor.fetchone()
        if user:
            print("Found user:", dict(user))
        else:
            print("User not found")
    except Exception as e:
        print("Error:", e)

if __name__ == '__main__':
    run()
