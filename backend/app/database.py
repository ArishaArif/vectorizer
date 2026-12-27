
"""Database engine and session management."""

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


# Use psycopg2, which is installed through psycopg2-binary.
database_url = make_url(settings.database_url)

if database_url.drivername in {"postgresql", "postgresql+psycopg"}:
    database_url = database_url.set(drivername="postgresql+psycopg2")

engine = create_engine(
    database_url,
    pool_pre_ping=True,
    pool_recycle=300,
)


SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    pass


def get_db():
    """Provide a database session for each request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
