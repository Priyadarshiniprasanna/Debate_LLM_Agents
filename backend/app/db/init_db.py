import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()


def init_database():
    DATABASE_URL = os.getenv("DATABASE_URL")
    schema_path = os.path.join(os.path.dirname(__file__), "schema.sql")

    with open(schema_path, "r") as f:
        schema_sql = f.read()

    conn = psycopg2.connect(DATABASE_URL)
    cursor = conn.cursor()

    try:
        cursor.execute(schema_sql)
        conn.commit()
        print("Database schema initialised successfully")
    except Exception as e:
        conn.rollback()
        print(f"Schema initialisation failed: {e}")
        raise
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    init_database()
