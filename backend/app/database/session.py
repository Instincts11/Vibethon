import ssl
from collections.abc import Generator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def engine_url(raw: str) -> tuple[str, bool]:
    """(SQLAlchemy URL, needs TLS) for a database URL as hosts hand it out.

    Postgres uses pg8000, a pure-Python driver: no compiled library, so it runs
    anywhere. libpq-only query options (`sslmode`, `channel_binding`) are
    removed; `sslmode=require` (Neon's default) becomes a verified TLS context.
    """
    for prefix in ("postgres://", "postgresql://", "postgresql+psycopg://", "postgresql+pg8000://"):
        if raw.startswith(prefix):
            parts = urlsplit("postgresql+pg8000://" + raw[len(prefix) :])
            query = dict(parse_qsl(parts.query))
            tls = query.pop("sslmode", "disable") not in {"disable", "allow", "prefer"}
            query.pop("channel_binding", None)
            return urlunsplit(parts._replace(query=urlencode(query))), tls
    return raw, False


def engine_options(url: str, tls: bool) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    # Serverless Postgres (e.g. Neon) suspends when idle and drops connections:
    # test each pooled connection before use and recycle them well before that.
    options: dict = {"pool_pre_ping": True, "pool_recycle": 240, "pool_size": 5, "max_overflow": 5}
    if tls:
        options["connect_args"] = {"ssl_context": ssl.create_default_context()}
    return options


settings = get_settings()
DATABASE_URL, _TLS = engine_url(settings.database_url)
engine = create_engine(DATABASE_URL, future=True, **engine_options(DATABASE_URL, _TLS))
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


def ensure_user_columns() -> None:
    """Add auth columns to databases created before passwords existed."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    names = {column["name"] for column in inspector.get_columns("users")}
    if "password_hash" not in names:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)"))


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema() -> None:
    """Idempotent, additive schema upgrades for databases created by older builds.

    ``Base.metadata.create_all`` creates missing tables but never alters existing
    ones. These statements mirror ``alembic/versions/0001_platform_engineering.py``
    so dev SQLite files upgrade in place; production should run Alembic.
    """
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    with engine.begin() as connection:
        if "financial_accounts" in tables:
            names = {column["name"] for column in inspector.get_columns("financial_accounts")}
            if "version" not in names:
                connection.execute(
                    text("ALTER TABLE financial_accounts ADD COLUMN version INTEGER NOT NULL DEFAULT 1")
                )
        if "transactions" in tables:
            indexes = {index["name"] for index in inspector.get_indexes("transactions")}
            if "ix_txn_user_category" not in indexes:
                connection.execute(
                    text(
                        "CREATE INDEX IF NOT EXISTS ix_txn_user_category ON transactions (user_id, category_id)"
                    )
                )
