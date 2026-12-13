from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

settings = get_settings()

is_sqlite = settings.database_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if is_sqlite else {}

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)

if is_sqlite:
    @event.listens_for(Engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Declarative base for SQLAlchemy ORM models."""


def get_db():
    """FastAPI dependency providing a scoped database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _migrate_existing_schema() -> None:
    """Safely add new columns / normalize legacy status values on existing SQLite/SQL DBs."""
    inspector = inspect(engine)
    if "investigations" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("investigations")}
    with engine.begin() as conn:
        if "ai_status" not in cols:
            conn.execute(
                text("ALTER TABLE investigations ADD COLUMN ai_status VARCHAR(32) NOT NULL DEFAULT 'Not Started'")
            )
            # Migrate legacy single-status rows into separate status & ai_status fields
            conn.execute(text("UPDATE investigations SET ai_status='Completed', status='Pending' WHERE status='completed'"))
            conn.execute(text("UPDATE investigations SET ai_status='Unavailable', status='Pending' WHERE status='ai_unavailable'"))
            conn.execute(text("UPDATE investigations SET ai_status='Failed', status='Pending' WHERE status='failed'"))
            conn.execute(text("UPDATE investigations SET ai_status='Processing', status='Pending' WHERE status='analyzing'"))
            conn.execute(text("UPDATE investigations SET status='Pending' WHERE status='pending'"))
            conn.execute(text("UPDATE investigations SET status='Resolved' WHERE status='resolved'"))
            conn.execute(text("UPDATE investigations SET status='Under Review' WHERE status='archived'"))


def init_db() -> None:
    """Create all database tables if they do not exist and apply safe schema migrations."""
    from app.models import investigation  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _migrate_existing_schema()
