from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


settings = get_settings()
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, future=True, connect_args=connect_args)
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
                connection.execute(text("ALTER TABLE financial_accounts ADD COLUMN version INTEGER NOT NULL DEFAULT 1"))
        if "transactions" in tables:
            indexes = {index["name"] for index in inspector.get_indexes("transactions")}
            if "ix_txn_user_category" not in indexes:
                connection.execute(text("CREATE INDEX IF NOT EXISTS ix_txn_user_category ON transactions (user_id, category_id)"))
