from pathlib import Path
from fastapi import FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field

from backend.db import get_connection, init_db
from backend.security import (
    create_session_token,
    get_user_id_by_token,
    hash_password,
    revoke_session_token,
    verify_password,
)

BASE_DIR = Path(__file__).resolve().parent.parent

app = FastAPI(title="LddStore API", version="3.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class OrderItemInput(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=20)


class OrderCreateRequest(BaseModel):
    items: list[OrderItemInput] = Field(min_length=1)


class FeedbackRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    message: str = Field(min_length=10, max_length=2000)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


def _require_user_id(authorization: str | None) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Требуется вход в аккаунт")
    token = authorization.removeprefix("Bearer ").strip()
    user_id = get_user_id_by_token(token)
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Сессия недействительна или истекла")
    return user_id


@app.get("/api/products")
def list_products(
    category: str | None = None,
    brand: str | None = None,
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    in_stock: bool | None = None,
):
    query = "SELECT id, slug, title, category, brand, price_rub, in_stock, image, description FROM products WHERE 1=1"
    params: list[object] = []

    if category:
        query += " AND category = ?"
        params.append(category)
    if brand:
        query += " AND brand = ?"
        params.append(brand)
    if min_price is not None:
        query += " AND price_rub >= ?"
        params.append(min_price)
    if max_price is not None:
        query += " AND price_rub <= ?"
        params.append(max_price)
    if in_stock is True:
        query += " AND in_stock = 1"

    query += " ORDER BY id ASC"
    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [dict(row) for row in rows]


@app.get("/api/products/{product_id}")
def get_product(product_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, slug, title, category, brand, price_rub, in_stock, image, description FROM products WHERE id = ?",
            (product_id,),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Товар не найден")
    return dict(row)


@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest):
    email_norm = payload.email.strip().lower()
    pw_hash = hash_password(payload.password)
    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_norm,)).fetchone()
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Пользователь с таким email уже существует")
        cur = conn.execute(
            "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)",
            (email_norm, payload.name.strip(), pw_hash),
        )
        conn.commit()
        user_id = cur.lastrowid
    token = create_session_token(user_id)
    return {"token": token, "user": {"id": user_id, "email": email_norm, "name": payload.name.strip()}}


@app.post("/api/auth/login")
def login(payload: LoginRequest):
    email_norm = payload.email.strip().lower()
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, email, name, password_hash FROM users WHERE email = ?",
            (email_norm,),
        ).fetchone()
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Неверный email или пароль")
    token = create_session_token(user["id"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user["name"]}}


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        revoke_session_token(authorization.removeprefix("Bearer ").strip())
    return {"ok": True}


@app.get("/api/me")
def get_profile(authorization: str | None = Header(default=None)):
    user_id = _require_user_id(authorization)
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, email, name, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")
    return dict(user)


@app.post("/api/orders", status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreateRequest, authorization: str | None = Header(default=None)):
    user_id = _require_user_id(authorization)
    with get_connection() as conn:
        total_rub = 0
        resolved_items: list[tuple[int, int, int]] = []
        for item in payload.items:
            prod = conn.execute(
                "SELECT id, price_rub, in_stock FROM products WHERE id = ?",
                (item.product_id,),
            ).fetchone()
            if prod is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Товар id={item.product_id} не найден")
            if not prod["in_stock"]:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Товар id={item.product_id} недоступен")
            total_rub += prod["price_rub"] * item.quantity
            resolved_items.append((prod["id"], item.quantity, prod["price_rub"]))

        cur = conn.execute(
            "INSERT INTO orders (user_id, status, total_rub) VALUES (?, 'created', ?)",
            (user_id, total_rub),
        )
        order_id = cur.lastrowid
        for product_id, qty, price_rub in resolved_items:
            conn.execute(
                "INSERT INTO order_items (order_id, product_id, quantity, price_rub) VALUES (?, ?, ?, ?)",
                (order_id, product_id, qty, price_rub),
            )
        conn.commit()
    return {"id": order_id, "status": "created", "total_rub": total_rub}


@app.get("/api/orders/my")
def my_orders(authorization: str | None = Header(default=None)):
    user_id = _require_user_id(authorization)
    with get_connection() as conn:
        orders = conn.execute(
            "SELECT id, status, total_rub, created_at FROM orders WHERE user_id = ? ORDER BY id DESC",
            (user_id,),
        ).fetchall()
    return [dict(row) for row in orders]


@app.post("/api/feedback", status_code=status.HTTP_201_CREATED)
def create_feedback(payload: FeedbackRequest):
    name_norm = payload.name.strip()
    email_norm = payload.email.strip().lower()
    message_norm = payload.message.strip()
    try:
        with get_connection() as conn:
            cur = conn.execute(
                "INSERT INTO feedback (name, email, message) VALUES (?, ?, ?)",
                (name_norm, email_norm, message_norm),
            )
            conn.commit()
            feedback_id = cur.lastrowid
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Не удалось сохранить обращение",
        )
    return {"id": feedback_id, "status": "saved", "message": "Сообщение сохранено"}


# Раздача статики ПР 1–2 тем же сервером (избегает проблем с CORS при открытии по file://)
app.mount("/", StaticFiles(directory=BASE_DIR, html=True), name="static")