"""Hosted Postgres URLs (Neon, Cloud SQL) map onto the pure-Python pg8000 driver."""

from app.database.session import engine_options, engine_url


def test_neon_url_uses_pg8000_with_verified_tls():
    url, tls = engine_url(
        "postgresql://app:secret@ep-x.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
    )
    assert url == "postgresql+pg8000://app:secret@ep-x.ap-southeast-1.aws.neon.tech/neondb"
    assert tls is True
    options = engine_options(url, tls)
    assert options["pool_pre_ping"] is True
    assert options["connect_args"]["ssl_context"].verify_mode.name == "CERT_REQUIRED"


def test_postgres_scheme_aliases_and_other_query_options_survive():
    url, tls = engine_url("postgres://u:p@db:5432/app?application_name=fintwin")
    assert url == "postgresql+pg8000://u:p@db:5432/app?application_name=fintwin"
    assert tls is False
    assert "connect_args" not in engine_options(url, tls)


def test_sqlite_is_unchanged():
    assert engine_url("sqlite:///./fintwin.db") == ("sqlite:///./fintwin.db", False)
    assert engine_options("sqlite:///./fintwin.db", False) == {"connect_args": {"check_same_thread": False}}
