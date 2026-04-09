# ─── database.py ──────────────────────────────────────────────────────────────
# This file sets up the connection to PostgreSQL using SQLAlchemy.
# Think of SQLAlchemy as a translator between Python code and SQL queries.

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

# Read the database URL from the .env file
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:password@localhost:5432/docprocessor")

# create_engine = opens a "pool" of connections to the DB
engine = create_engine(DATABASE_URL)

# SessionLocal = a factory that creates DB sessions (one session per request)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base = all our models (tables) will inherit from this
Base = declarative_base()


def get_db():
    """
    FastAPI Dependency: gives each API request its own DB session,
    and automatically closes it when the request is done.
    """
    db = SessionLocal()
    try:
        yield db          # ← hand the session to the route function
    finally:
        db.close()        # ← always close, even on errors
