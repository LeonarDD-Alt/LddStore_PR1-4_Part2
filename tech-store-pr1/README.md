# LddStore — Магазин электроники (Вариант № 3)

Веб-приложение (FastAPI + SQLite + HTML/CSS/JS), подготовленное в рамках ПР № 1–4[cite: 9, 10].

## Ссылки
- Репозиторий: `https://github.com/LeonarDD-Alt/tech-store-pr1`
- Развёрнутое приложение (HTTPS): `https://<ВАШ-СЕРВИС>.onrender.com/`

## Переменные окружения
См. `.env.example`:
- `DATABASE_URL` — путь к SQLite (по умолчанию `sqlite:///./backend/data/lddstore.db`)[cite: 9]
- `SECRET_KEY` — секретный ключ (задаётся в окружении хостинга, не в коде)[cite: 9]
- `AUTH_TOKEN_TTL_SECONDS` — время жизни сессии в секундах

## Запуск
### Локально (Windows / без Docker)
```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000