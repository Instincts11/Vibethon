"""Platform engineering: optimistic locking, job queue, extra indexes.

Revision ID: 0001_platform_engineering
Revises:
Create Date: 2026-12-08

The base tables were historically created with ``Base.metadata.create_all``.
This first tracked revision is additive only, so it is safe on any database
that already has them (``alembic stamp`` is not required).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_platform_engineering"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table: str) -> set[str]:
    return {column["name"] for column in sa.inspect(op.get_bind()).get_columns(table)}


def _tables() -> set[str]:
    return set(sa.inspect(op.get_bind()).get_table_names())


def upgrade() -> None:
    tables = _tables()
    if "financial_accounts" in tables and "version" not in _columns("financial_accounts"):
        op.add_column(
            "financial_accounts",
            sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        )
    if "transactions" in tables:
        existing = {index["name"] for index in sa.inspect(op.get_bind()).get_indexes("transactions")}
        if "ix_txn_user_category" not in existing:
            op.create_index("ix_txn_user_category", "transactions", ["user_id", "category_id"])
    if "background_jobs" not in tables:
        op.create_table(
            "background_jobs",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False, index=True),
            sa.Column("job_type", sa.String(64), nullable=False),
            sa.Column("status", sa.String(16), nullable=False, server_default="queued"),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("max_attempts", sa.Integer(), nullable=False, server_default="3"),
            sa.Column("params_json", sa.Text(), nullable=False, server_default="{}"),
            sa.Column("result_json", sa.Text(), nullable=True),
            sa.Column("last_error", sa.String(500), nullable=True),
            sa.Column("run_after", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_jobs_status_run_after", "background_jobs", ["status", "run_after"])
        op.create_index("ix_jobs_user_created", "background_jobs", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_jobs_user_created", table_name="background_jobs")
    op.drop_index("ix_jobs_status_run_after", table_name="background_jobs")
    op.drop_table("background_jobs")
    op.drop_index("ix_txn_user_category", table_name="transactions")
    with op.batch_alter_table("financial_accounts") as batch:
        batch.drop_column("version")
