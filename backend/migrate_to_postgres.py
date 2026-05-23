"""Migrate data from SQLite to PostgreSQL."""
import sqlite3
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from database import Base, User, Scan, Appointment, Prescription

# Source: SQLite
SQLITE_PATH = os.path.join(os.path.dirname(__file__), "gutpulse.db")

# Destination: PostgreSQL (from env)
PG_URL = os.getenv("DATABASE_URL", "postgresql://gutpulse:gutpulse_secret@localhost:5432/gutpulse")
if PG_URL.startswith("postgres://"):
    PG_URL = PG_URL.replace("postgres://", "postgresql://", 1)

pg_engine = create_engine(PG_URL, pool_pre_ping=True)
PgSession = sessionmaker(bind=pg_engine)

# Create all tables in Postgres
Base.metadata.create_all(pg_engine)
print("Tables created in PostgreSQL.")

# Read SQLite
conn = sqlite3.connect(SQLITE_PATH)
conn.row_factory = sqlite3.Row

session = PgSession()

# Migrate users
rows = conn.execute("SELECT * FROM users").fetchall()
for r in rows:
    d = dict(r)
    if not session.query(User).filter_by(id=d["id"]).first():
        session.add(User(**d))
print(f"Users: {len(rows)} migrated")

# Migrate scans
rows = conn.execute("SELECT * FROM scans").fetchall()
for r in rows:
    d = dict(r)
    # JSON fields stored as text in SQLite need parsing
    import json
    if d.get("red_flags") and isinstance(d["red_flags"], str):
        d["red_flags"] = json.loads(d["red_flags"])
    if d.get("full_result") and isinstance(d["full_result"], str):
        d["full_result"] = json.loads(d["full_result"])
    if not session.query(Scan).filter_by(id=d["id"]).first():
        session.add(Scan(**d))
print(f"Scans: {len(rows)} migrated")

# Migrate appointments
rows = conn.execute("SELECT * FROM appointments").fetchall()
for r in rows:
    d = dict(r)
    if not session.query(Appointment).filter_by(id=d["id"]).first():
        session.add(Appointment(**d))
print(f"Appointments: {len(rows)} migrated")

# Migrate prescriptions
rows = conn.execute("SELECT * FROM prescriptions").fetchall()
for r in rows:
    d = dict(r)
    if not session.query(Prescription).filter_by(id=d["id"]).first():
        session.add(Prescription(**d))
print(f"Prescriptions: {len(rows)} migrated")

session.commit()
session.close()
conn.close()
print("\nMigration complete!")
