from sqlalchemy import create_engine, Column, String, Integer, Float, Boolean, DateTime, Text, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from datetime import datetime
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./gutpulse.db")

# Handle async postgres URL prefix if needed
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ── Models ─────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True)
    username = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Scan(Base):
    __tablename__ = "scans"

    id = Column(String, primary_key=True)
    user_id = Column(String, nullable=False, index=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    score = Column(Integer, nullable=False)
    diagnosis = Column(String)
    triage_level = Column(String)
    details = Column(Text)
    pattern = Column(String)
    sounds_per_minute = Column(Integer)
    red_flags = Column(JSON, default=[])
    recommendation = Column(Text)
    full_result = Column(JSON)


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(String, primary_key=True)
    user_id = Column(String, nullable=False, index=True)
    status = Column(String, nullable=False)
    provider = Column(String)
    specialty = Column(String)
    time = Column(String)
    location = Column(String)
    confirmation_id = Column(String)
    booked_at = Column(DateTime, default=datetime.utcnow)
    source = Column(String)
    consultation_type = Column(String)
    preferred_time = Column(String)
    scan_id = Column(String)


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(String, primary_key=True)
    user_id = Column(String, nullable=False, index=True)
    medication = Column(String, nullable=False)
    dosage = Column(String)
    duration = Column(String)
    prescribed_by = Column(String)
    doctor_specialty = Column(String)
    consultation_type = Column(String)
    clinic_name = Column(String)
    date = Column(String)
    notes = Column(Text)


# ── DB Utilities ───────────────────────────────────────────────────

def init_db():
    """Create all tables if they don't exist."""
    Base.metadata.create_all(bind=engine)


def get_db():
    """FastAPI dependency for database sessions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
