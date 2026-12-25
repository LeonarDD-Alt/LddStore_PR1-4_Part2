import os
import sqlite3
from pathlib import Path


def _resolve_db_path() -> Path:
    raw_url = os.getenv("DATABASE_URL", "").strip()
    if raw_url.startswith("sqlite:///"):
        raw_path = raw_url.removeprefix("sqlite:///")
    elif raw_url:
        raw_path = raw_url
    else:
        raw_path = str(Path(__file__).resolve().parent / "lddstore.db")

    db_path = Path(raw_path)
    if not db_path.is_absolute():
        db_path = (Path.cwd() / db_path).resolve()

    db_path.parent.mkdir(parents=True, exist_ok=True)
    return db_path


DB_PATH = _resolve_db_path()


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


SEED_PRODUCTS = [
    ("galaxy-s24", "Samsung Galaxy S24", "smartphones", "Samsung", 74990, 1, "images/b9.png", "Флагманский смартфон с AMOLED-экраном."),
    ("iphone-15", "Apple iPhone 15", "smartphones", "Apple", 84990, 1, "images/orig.png", "Смартфон с чипом A16 Bionic и USB-C."),
    ("pixel-8a", "Google Pixel 8a", "smartphones", "Google", 52990, 1, "images/google-pixel-8a.png", "Компактный смартфон с акцентом на камеру."),
    ("zenbook-14", "ASUS Zenbook 14", "laptops", "ASUS", 96990, 1, "images/3467561.png", "Тонкий ультрабук для работы и учебы."),
    ("macbook-air-m3", "MacBook Air 13 M3", "laptops", "Apple", 124990, 1, "images/orig2.png", "Бесшумный ноутбук с автономностью до 18 часов."),
    ("thinkpad-e14", "Lenovo ThinkPad E14", "laptops", "Lenovo", 82990, 0, "images/3467561.png", "Надежный ноутбук с удобной клавиатурой."),
    ("wh-1000xm5", "Sony WH-1000XM5", "audio", "Sony", 32990, 1, "images/orig (1).png", "Накладные наушники с активным шумоподавлением."),
    ("buds2-pro", "Samsung Galaxy Buds2 Pro", "audio", "Samsung", 14990, 1, "images/0v9fntlyv2tlr2bb7x7u3y7on8xyrsi0.png", "TWS-наушники с шумоподавлением и защитой IPX7."),
    ("watch-series-9", "Apple Watch Series 9", "watches", "Apple", 41990, 1, "images/7669795536.png", "Смарт-часы с датчиками здоровья и пульса."),
    ("galaxy-watch-6", "Samsung Galaxy Watch 6", "watches", "Samsung", 27990, 1, "images/b0.png", "Часы на Wear OS с анализом сна."),
    ("xiaomi-pad-6", "Xiaomi Pad 6", "tablets", "Xiaomi", 34490, 1, "images/orig (2).png", "Планшет с экраном 144 Гц и батареей 8840 мА·ч."),
    ("ipad-air-m2", "iPad Air 11 M2", "tablets", "Apple", 69990, 1, "images/apple_ipad_air.png", "Планшет для заметок, графики и видео."),
    ("lg-ultragear-27", "LG UltraGear 27GP850", "monitors", "LG", 36800, 1, "images/DZ-04.png", "Игровой монитор QHD 165 Гц."),
    ("asus-proart-27", "ASUS ProArt PA278QV", "monitors", "ASUS", 33200, 1, "images/ASUS-ProArt-PA278QV.png", "IPS-монитор с точной цветопередачей."),
    ("xiaomi-14", "Xiaomi 14", "smartphones", "Xiaomi", 67990, 1, "images/orig.png", "Компактный флагман с оптикой Leica."),
    ("jbl-charge-5", "Sony WH-1000XM5 Special", "audio", "Sony", 15990, 1, "images/orig (1).png", "Портативная аудиосистема для выездов."),
]


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                brand TEXT NOT NULL,
                price_rub INTEGER NOT NULL CHECK (price_rub > 0),
                in_stock INTEGER NOT NULL DEFAULT 1,
                image TEXT NOT NULL,
                description TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'created',
                total_rub INTEGER NOT NULL CHECK (total_rub >= 0),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                quantity INTEGER NOT NULL CHECK (quantity > 0),
                price_rub INTEGER NOT NULL CHECK (price_rub > 0),
                FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products (id)
            );

            CREATE TABLE IF NOT EXISTS feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        existing = conn.execute("SELECT COUNT(*) AS cnt FROM products").fetchone()["cnt"]
        if existing == 0:
            conn.executemany(
                """
                INSERT INTO products (slug, title, category, brand, price_rub, in_stock, image, description)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                SEED_PRODUCTS,
            )
        conn.commit()