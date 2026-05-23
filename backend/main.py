from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from openai import OpenAI
from dotenv import load_dotenv
from pydantic import BaseModel
from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy.orm import Session
import os
import json
import tempfile
import uuid
from datetime import datetime, timedelta
from typing import Optional

from database import init_db, get_db, User, Scan, Appointment, Prescription

load_dotenv()

app = FastAPI(title="Gut Pulse API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Initialize database on startup ────────────────────────────────
@app.on_event("startup")
def startup():
    init_db()

# ── JWT Config ─────────────────────────────────────────────────────
JWT_SECRET = os.getenv("JWT_SECRET", "gastro-pulse-dev-secret-change-in-prod")
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 24

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


# ── Data storage: PostgreSQL via SQLAlchemy (see database.py) ─────


# ── Auth Models ────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    username: str
    password: str
    name: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


# ── JWT Helpers ────────────────────────────────────────────────────
def _hash_password(password: str) -> str:
    return pwd_context.hash(password)


def _verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def _create_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(hours=JWT_EXPIRY_HOURS)
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def _decode_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except JWTError:
        return None


async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> dict:
    payload = _decode_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.query(User).filter(User.id == payload.get("user_id")).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return {"user_id": user.id, "username": user.username, "name": user.name, "password_hash": user.password_hash, "created_at": user.created_at.isoformat() if user.created_at else ""}


# ── Auth Endpoints ─────────────────────────────────────────────────
@app.post("/auth/register", response_model=AuthResponse)
async def register(req: RegisterRequest, db: Session = Depends(get_db)):
    # Check if username taken
    existing = db.query(User).filter(User.username == req.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")

    user_id = f"U-{uuid.uuid4().hex[:8].upper()}"
    new_user = User(
        id=user_id,
        username=req.username,
        password_hash=_hash_password(req.password),
        name=req.name,
        created_at=datetime.utcnow(),
    )
    db.add(new_user)
    db.commit()

    token = _create_token({"user_id": user_id, "username": req.username})
    return AuthResponse(
        access_token=token,
        user={"user_id": user_id, "username": req.username, "name": req.name},
    )


@app.post("/auth/login", response_model=AuthResponse)
async def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # Find user by username
    user = db.query(User).filter(User.username == form.username).first()

    if not user or not _verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = _create_token({"user_id": user.id, "username": user.username})
    return AuthResponse(
        access_token=token,
        user={"user_id": user.id, "username": user.username, "name": user.name},
    )


@app.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "user_id": current_user["user_id"],
        "username": current_user["username"],
        "name": current_user["name"],
    }

GGASTRO_PROVIDERS = [
    {"name": "Dr. Priya Sharma", "specialty": "IBD Specialist", "location": "GI Suite 4B", "available": True, "rating": 4.9, "experience": "12 years", "reviews": 284, "languages": "English, Hindi"},
    {"name": "Dr. James Chen", "specialty": "Motility Specialist", "location": "GI Suite 2A", "available": True, "rating": 4.8, "experience": "9 years", "reviews": 196, "languages": "English, Mandarin"},
    {"name": "Dr. Sarah Williams", "specialty": "General Gastroenterology", "location": "GI Clinic 1", "available": True, "rating": 4.7, "experience": "15 years", "reviews": 412, "languages": "English"},
    {"name": "Dr. Anil Kapoor", "specialty": "Hepatology & Liver Specialist", "location": "GI Suite 3C", "available": True, "rating": 4.8, "experience": "11 years", "reviews": 237, "languages": "English, Hindi, Punjabi"},
    {"name": "Dr. Emily Torres", "specialty": "Pediatric Gastroenterology", "location": "GI Clinic 2", "available": True, "rating": 4.9, "experience": "8 years", "reviews": 153, "languages": "English, Spanish"},
    {"name": "Dr. Ravi Menon", "specialty": "Functional GI & IBS Specialist", "location": "GI Suite 1A", "available": True, "rating": 4.6, "experience": "14 years", "reviews": 328, "languages": "English, Hindi, Malayalam"},
]

GGASTRO_SLOTS = [
    {"time": "11:30 AM Today", "available": True},
    {"time": "2:00 PM Today", "available": True},
    {"time": "4:15 PM Today", "available": True},
    {"time": "9:00 AM Tomorrow", "available": True},
    {"time": "10:45 AM Tomorrow", "available": True},
]

# ── Clinics Database with Doctors & Wait Times ────────────────────
import random

CLINICS = [
    {
        "id": "clinic-1",
        "name": "gGastro Clinic — Downtown",
        "address": "42 Health St, Medical Tower, Floor 3",
        "phone": "+91-11-4567-8901",
        "hours": "8:00 AM – 8:00 PM",
        "rating": 4.8,
        "distance_km": 2.3,
        "doctors": [
            {"name": "Dr. Priya Sharma", "specialty": "IBD Specialist", "rating": 4.9, "experience": "12 years", "next_available": "11:30 AM Today"},
            {"name": "Dr. Sarah Williams", "specialty": "General Gastroenterology", "rating": 4.7, "experience": "15 years", "next_available": "2:00 PM Today"},
        ],
    },
    {
        "id": "clinic-2",
        "name": "MedPlus GI Center — Sector 18",
        "address": "Block C, Sector 18, Noida",
        "phone": "+91-120-456-7890",
        "hours": "9:00 AM – 9:00 PM",
        "rating": 4.6,
        "distance_km": 4.1,
        "doctors": [
            {"name": "Dr. James Chen", "specialty": "Motility Specialist", "rating": 4.8, "experience": "9 years", "next_available": "12:15 PM Today"},
            {"name": "Dr. Ravi Menon", "specialty": "Functional GI & IBS Specialist", "rating": 4.6, "experience": "14 years", "next_available": "3:30 PM Today"},
            {"name": "Dr. Neha Gupta", "specialty": "General Gastroenterology", "rating": 4.5, "experience": "7 years", "next_available": "10:00 AM Tomorrow"},
        ],
    },
    {
        "id": "clinic-3",
        "name": "Apollo GI & Liver Clinic",
        "address": "Apollo Hospital, Sarita Vihar, Delhi",
        "phone": "+91-11-2345-6789",
        "hours": "24/7 (Emergency)",
        "rating": 4.9,
        "distance_km": 6.8,
        "doctors": [
            {"name": "Dr. Anil Kapoor", "specialty": "Hepatology & Liver Specialist", "rating": 4.8, "experience": "11 years", "next_available": "4:00 PM Today"},
            {"name": "Dr. Emily Torres", "specialty": "Pediatric Gastroenterology", "rating": 4.9, "experience": "8 years", "next_available": "9:00 AM Tomorrow"},
        ],
    },
    {
        "id": "clinic-4",
        "name": "Max Super Specialty — Patparganj",
        "address": "108A, IP Extension, Patparganj",
        "phone": "+91-11-4678-9012",
        "hours": "8:00 AM – 10:00 PM",
        "rating": 4.7,
        "distance_km": 5.2,
        "doctors": [
            {"name": "Dr. Vikram Singh", "specialty": "Surgical Gastroenterology", "rating": 4.7, "experience": "18 years", "next_available": "1:00 PM Today"},
            {"name": "Dr. Ananya Patel", "specialty": "IBD & Crohn's Specialist", "rating": 4.8, "experience": "10 years", "next_available": "5:30 PM Today"},
            {"name": "Dr. Rohit Malhotra", "specialty": "General Gastroenterology", "rating": 4.5, "experience": "6 years", "next_available": "11:00 AM Tomorrow"},
        ],
    },
    {
        "id": "clinic-5",
        "name": "Fortis GI & Endoscopy Center",
        "address": "Fortis Hospital, Shalimar Bagh",
        "phone": "+91-11-5678-1234",
        "hours": "8:30 AM – 7:30 PM",
        "rating": 4.8,
        "distance_km": 8.5,
        "doctors": [
            {"name": "Dr. Meera Krishnan", "specialty": "Endoscopy & GI Oncology", "rating": 4.9, "experience": "16 years", "next_available": "3:00 PM Today"},
            {"name": "Dr. Sanjay Bhatt", "specialty": "Motility & Functional GI", "rating": 4.6, "experience": "13 years", "next_available": "9:30 AM Tomorrow"},
        ],
    },
]


def get_simulated_wait_time(clinic_id: str) -> int:
    """Simulate real-time waiting time in minutes based on clinic load."""
    random.seed(hash(clinic_id + str(int(datetime.now().timestamp()) // 60)))  # Changes every minute
    base_wait = {"clinic-1": 12, "clinic-2": 18, "clinic-3": 25, "clinic-4": 15, "clinic-5": 20}
    base = base_wait.get(clinic_id, 15)
    return max(5, base + random.randint(-8, 10))


@app.get("/clinics")
async def get_clinics(current_user: dict = Depends(get_current_user)):
    """Get all clinics with real-time wait times and doctor availability."""
    result = []
    for clinic in CLINICS:
        wait_time = get_simulated_wait_time(clinic["id"])
        result.append({
            **clinic,
            "current_wait_minutes": wait_time,
            "wait_status": "Low" if wait_time <= 15 else "Moderate" if wait_time <= 25 else "High",
        })
    return {"clinics": result}


@app.post("/clinics/{clinic_id}/book")
async def book_clinic_appointment(
    clinic_id: str,
    doctor_name: str = "",
    preferred_time: str = "",
    current_user: dict = Depends(get_current_user),
):
    """Book an appointment at a specific clinic with a chosen doctor."""
    clinic = next((c for c in CLINICS if c["id"] == clinic_id), None)
    if not clinic:
        return {"status": "error", "message": "Clinic not found"}

    doctor = None
    if doctor_name:
        doctor = next((d for d in clinic["doctors"] if d["name"] == doctor_name), None)
    if not doctor:
        doctor = clinic["doctors"][0]

    time_slot = preferred_time or doctor["next_available"]

    return {
        "status": "confirmed",
        "clinic_name": clinic["name"],
        "clinic_address": clinic["address"],
        "doctor": doctor["name"],
        "specialty": doctor["specialty"],
        "time": time_slot,
        "confirmation_id": f"GP-{uuid.uuid4().hex[:8].upper()}",
        "estimated_wait": get_simulated_wait_time(clinic_id),
        "category": "Colonoscopy",
        "sub_category": "Bowel Analysis",
        "message": f"Appointment confirmed with {doctor['name']} at {clinic['name']}",
    }


def get_client() -> OpenAI:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY environment variable is not set.")
    return OpenAI(api_key=api_key, base_url="https://api.groq.com/openai/v1")


# ── Triage Agent: Determines urgency from score ──────────────────
def classify_triage(score: int) -> dict:
    if score <= 29:
        return {
            "triage_level": "EMERGENCY",
            "triage_color": "red",
            "urgency": "Potential mechanical obstruction detected — hypoactive or absent bowel sounds. Seek immediate medical evaluation. This is NOT a technical error; the scan captured insufficient gut activity which may indicate a blockage.",
            "finding": "Mechanical Obstruction Suspected",
            "auto_schedule": True,
            "slot_priority": "earliest",
        }
    elif score <= 59:
        return {
            "triage_level": "URGENT",
            "triage_color": "orange",
            "urgency": "Hyperactive bowel sounds detected — elevated frequency and intensity suggest possible IBS/IBD flare or inflammatory activity. Follow-up with a GI specialist is recommended.",
            "finding": "Hyperactive Bowel — Possible IBS/IBD Flare",
            "auto_schedule": True,
            "slot_priority": "same_day",
        }
    elif score <= 80:
        return {
            "triage_level": "ROUTINE",
            "triage_color": "yellow",
            "urgency": "Minor variations detected — not clinically concerning. Monitor symptoms and schedule a visit if they persist.",
            "finding": "Mild Peristaltic Variation",
            "auto_schedule": False,
            "slot_priority": None,
        }
    else:
        return {
            "triage_level": "HEALTHY",
            "triage_color": "green",
            "urgency": "Normal bowel sounds detected — no abnormalities found.",
            "finding": "Normal Bowel Activity",
            "auto_schedule": False,
            "slot_priority": None,
        }


# ── Scheduling Agent: Finds open gGastro slots autonomously ──────
def find_ggastro_slot(triage: dict, score: int) -> Optional[dict]:
    if not triage["auto_schedule"]:
        return None

    # Select provider based on diagnosis severity
    if score <= 29:
        provider = GGASTRO_PROVIDERS[1]  # Motility specialist for obstruction
    elif score <= 45:
        provider = GGASTRO_PROVIDERS[0]  # IBD specialist for flares
    else:
        provider = GGASTRO_PROVIDERS[2]  # General GI

    # Find earliest available slot
    for slot in GGASTRO_SLOTS:
        if slot["available"]:
            slot["available"] = False  # Reserve it
            return {
                "status": "auto_scheduled",
                "provider": provider["name"],
                "specialty": provider["specialty"],
                "time": slot["time"],
                "location": provider["location"],
                "confirmation_id": f"GP-{uuid.uuid4().hex[:8].upper()}",
                "clinic_notified": True,
                "patient_alert_sent": True,
                "category": "Colonoscopy",
                "sub_category": "Bowel Analysis",
            }

    return {
        "status": "waitlisted",
        "message": "No open slots — patient added to priority waitlist.",
        "clinic_notified": True,
        "patient_alert_sent": True,
    }


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "gut-pulse", "version": "2.0.0"}


@app.post("/analyze-gut-health")
async def analyze_audio(file: UploadFile = File(...), current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Full Agentic Pipeline:
      1. Acoustic capture → Whisper transcription (Borborygmi analysis)
      2. Clinical reasoning → LLM-based GI motility assessment
      3. Triage classification → Severity-based routing
      4. Autonomous scheduling → gGastro slot reservation if flare detected
    """
    user_id = current_user["user_id"]
    suffix = os.path.splitext(file.filename)[1] if file.filename else ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        client = get_client()

        # ── Step 1: Acoustic IoT → Whisper Transcription ─────────
        with open(tmp_path, "rb") as audio_file:
            transcript = client.audio.transcriptions.create(
                model="whisper-large-v3",
                file=audio_file,
                prompt=(
                    "Listening for borborygmi: bowel sounds, intestinal gurgles, "
                    "rumbling, clicks, high-pitched tinkles, rushing sounds, and "
                    "peristaltic activity. Note frequency, intensity, pitch changes, "
                    "and periods of silence."
                ),
            )

        # ── Step 2: Agentic Clinical Reasoning (Llama 3.3) ───────
        analysis_prompt = f"""You are a GI Medical Analysis Agent specializing in auscultation-based diagnostics.

PATIENT AUDIO TRANSCRIPT: "{transcript.text}"

IMPORTANT CONSTRAINTS:
- You are analyzing AUDIO of bowel sounds only. You have NO information about patient pain, symptoms, or medical history.
- NEVER mention "pain", "knee pain", "abdominal pain", "patient reports", or any symptom the patient did NOT provide.
- Only describe what you can infer from the SOUND characteristics (frequency, pitch, rhythm, intensity, duration).
- Do NOT invent or assume any patient-reported symptoms.

Analyze the bowel sounds (Borborygmi) using clinical auscultation criteria:

SCORING CRITERIA (STRICT — diagnosis MUST match the score range):
• 81-100 (Healthy): Regular bowel sounds, 5-30 sounds/min, normal pitch and rhythm. Diagnosis examples: "Normal Bowel Activity", "Healthy Peristalsis"
• 60-80 (Normal Peristalsis): Active gut with minor variations, no concerning patterns. Diagnosis examples: "Mild Peristaltic Variation", "Active Normal Digestion"
• 30-59 (Hyperactive — IBD/IBS Flare): Rapid (>30/min), high-pitched, rushing sounds suggesting inflammation. Diagnosis examples: "Hyperactive Bowel — Possible IBS Flare", "Inflammatory Bowel Activity". NEVER diagnose obstruction in this range.
• 0-29 (Hypoactive/Absent — Potential Obstruction): Fewer than 5 sounds/min or absent sounds, high-pitched metallic tinkles. Diagnosis examples: "Hypoactive Bowel — Possible Obstruction", "Absent Bowel Sounds". ONLY diagnose obstruction if score is below 30.

CRITICAL RULES:
- The "diagnosis" field MUST be consistent with the score range above.
- Score 30-59 = hyperactive/inflammatory pattern. NEVER mention "obstruction" for scores >= 30.
- Score 0-29 = hypoactive/absent pattern. Only this range can mention "obstruction".
- The "pattern" field must match: score >= 60 → "normal", score 30-59 → "hyperactive", score < 30 → "hypoactive" or "absent"

ASSESSMENT REQUIREMENTS:
1. Estimate sounds-per-minute from audio characteristics
2. Identify any red-flag patterns (absent sounds, metallic tinkles, continuous rushing)
3. Consider IBD/IBS flare indicators vs mechanical obstruction signs

Return ONLY valid JSON:
{{
  "score": <number 0-100>,
  "diagnosis": "<clinical diagnosis matching score range — see rules above>",
  "details": "<2-3 sentence clinical explanation referencing specific sound patterns>",
  "sounds_per_minute": <estimated number>,
  "pattern": "<normal|hyperactive|hypoactive|absent>",
  "red_flags": ["<list any red flags or empty array>"],
  "action_required": <true if score < 60>,
  "recommendation": "<specific clinical next step>"
}}"""

        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": analysis_prompt}],
            temperature=0.3,
        )

        result_text = response.choices[0].message.content.strip()

        # Parse AI response
        try:
            if result_text.startswith("```"):
                result_text = result_text.split("\n", 1)[1].rsplit("```", 1)[0].strip()
            result = json.loads(result_text)
        except json.JSONDecodeError:
            result = {
                "score": 65,
                "diagnosis": "Normal Peristalsis",
                "details": result_text,
                "sounds_per_minute": 15,
                "pattern": "normal",
                "red_flags": [],
                "action_required": False,
                "recommendation": "Continue routine monitoring.",
            }

        # ── Post-processing: Enforce score-diagnosis consistency ──
        score = result.get("score", 65)
        pattern = result.get("pattern", "normal")
        diagnosis = result.get("diagnosis", "")

        # Fix mismatched pattern
        if score >= 60 and pattern in ("hypoactive", "absent"):
            result["pattern"] = "normal"
        elif 30 <= score < 60 and pattern in ("hypoactive", "absent"):
            result["pattern"] = "hyperactive"
        elif score < 30 and pattern in ("normal", "hyperactive"):
            result["pattern"] = "hypoactive"

        # Fix mismatched diagnosis (obstruction should ONLY appear for score < 30)
        obstruction_terms = ["obstruction", "obstructive", "hypoactive", "absent"]
        if score >= 30 and any(term in diagnosis.lower() for term in obstruction_terms):
            if 30 <= score < 60:
                result["diagnosis"] = "Hyperactive Bowel — Possible IBS/IBD Flare"
                result["pattern"] = "hyperactive"
            elif 60 <= score < 80:
                result["diagnosis"] = "Mild Peristaltic Variation"
                result["pattern"] = "normal"
            else:
                result["diagnosis"] = "Normal Bowel Activity"
                result["pattern"] = "normal"

        # For score < 30, enforce clear obstruction diagnosis
        if score < 30:
            result["diagnosis"] = "Potential Mechanical Obstruction"
            result["pattern"] = "hypoactive"

        # ── Step 3: Triage Agent ─────────────────────────────────
        triage = classify_triage(score)
        result["triage"] = triage

        # ── Step 4: Patient Choice for Abnormal Findings ─────────
        # Instead of auto-scheduling, let the patient choose their preferred
        # follow-up method (callback, virtual consult, or in-clinic visit)
        appointment = None
        if triage["triage_level"] in ("EMERGENCY", "URGENT"):
            # Flag that action is needed but let patient decide HOW
            result["action_required"] = True
            result["follow_up_options"] = [
                {"type": "callback", "label": "Doctor Callback", "description": "A GI specialist will call you"},
                {"type": "virtual", "label": "Virtual Video Consultation", "description": "Face-to-face video call with a doctor"},
                {"type": "clinic", "label": "In-Clinic Appointment", "description": "Physical visit to a nearby clinic"},
            ]
            if triage["triage_level"] == "EMERGENCY":
                appointment = {
                    "status": "pending_patient_choice",
                    "severity": "critical",
                    "message": "Potential Mechanical Obstruction Detected — Hypoactive or absent bowel sounds indicate a possible bowel blockage. Immediate medical evaluation is strongly advised. Please visit your nearest emergency department or choose a follow-up option below.",
                    "urgency": triage["urgency"],
                    "finding": triage["finding"],
                }
            else:
                appointment = {
                    "status": "pending_patient_choice",
                    "severity": "urgent",
                    "message": "Hyperactive bowel activity detected — rapid, high-pitched sounds suggest a possible IBS/IBD flare or inflammatory condition. Follow-up with a GI specialist is recommended.",
                    "urgency": triage["urgency"],
                    "finding": triage["finding"],
                }
        result["appointment"] = appointment

        # ── Step 5: Record scan in patient history ───────────────
        scan_id = f"SCAN-{uuid.uuid4().hex[:8].upper()}"
        scan_timestamp = datetime.utcnow()
        db_scan = Scan(
            id=scan_id,
            user_id=user_id,
            timestamp=scan_timestamp,
            score=score,
            diagnosis=result.get("diagnosis"),
            triage_level=triage["triage_level"],
            details=result.get("details"),
            pattern=result.get("pattern"),
            sounds_per_minute=result.get("sounds_per_minute"),
            red_flags=result.get("red_flags", []),
            recommendation=result.get("recommendation"),
            full_result=result,
        )
        db.add(db_scan)
        db.commit()

        result["scan_id"] = scan_id
        result["timestamp"] = scan_timestamp.isoformat()

        return result

    finally:
        os.unlink(tmp_path)


@app.get("/patient-history")
async def get_patient_history(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Returns all past scans for the authenticated user."""
    user_id = current_user["user_id"]
    scans = db.query(Scan).filter(Scan.user_id == user_id).order_by(Scan.timestamp.desc()).all()
    scan_dicts = [
        {"scan_id": s.id, "timestamp": s.timestamp.isoformat() if s.timestamp else "", "score": s.score, "diagnosis": s.diagnosis, "triage_level": s.triage_level}
        for s in scans
    ]
    return {
        "patient_id": user_id,
        "name": current_user["name"],
        "total_scans": len(scan_dicts),
        "scans": scan_dicts,
        "trend": _compute_trend(scan_dicts),
    }


def _compute_trend(scans: list[dict]) -> str:
    if len(scans) < 2:
        return "insufficient_data"
    recent = scans[-1]["score"]
    previous = scans[-2]["score"]
    if recent > previous + 5:
        return "improving"
    elif recent < previous - 5:
        return "declining"
    return "stable"


# ── Patient Profile ────────────────────────────────────────────────
SAMPLE_PRESCRIPTIONS = [
    {
        "id": "RX-001",
        "medication": "Rifaximin 550mg",
        "dosage": "1 tablet 3x/day with meals",
        "duration": "14 days",
        "prescribed_by": "Dr. Priya Sharma",
        "doctor_specialty": "IBD Specialist",
        "consultation_type": "virtual",
        "clinic_name": None,
        "date": "2026-05-03",
        "status": "active",
        "notes": "Prescribed via Video Consultation after Gut Pulse scan (Score: 45/100). Scan revealed hyperactive bowel sounds at 28/min with irregular pattern suggesting SIBO. Follow-up scan recommended in 2 weeks.",
    },
    {
        "id": "RX-002",
        "medication": "Probiotics (VSL#3)",
        "dosage": "1 sachet daily before breakfast",
        "duration": "30 days",
        "prescribed_by": "Dr. Sarah Williams",
        "doctor_specialty": "General Gastroenterology",
        "consultation_type": "virtual",
        "clinic_name": None,
        "date": "2026-04-20",
        "status": "active",
        "notes": "Gut flora restoration post-antibiotic course. Prescribed during virtual video consultation. Refrigerate after opening.",
    },
    {
        "id": "RX-003",
        "medication": "Dicyclomine 20mg",
        "dosage": "As needed before meals",
        "duration": "PRN (as needed)",
        "prescribed_by": "Dr. Priya Sharma",
        "doctor_specialty": "IBD Specialist",
        "consultation_type": "clinic_visit",
        "clinic_name": "Apollo GI & Liver Clinic",
        "date": "2026-03-15",
        "status": "completed",
        "notes": "For IBS cramping episodes. Prescribed during in-person clinic visit after colonoscopy review.",
    },
    {
        "id": "RX-004",
        "medication": "Ondansetron 4mg",
        "dosage": "1 tablet as needed (max 3/day)",
        "duration": "PRN (as needed)",
        "prescribed_by": "Dr. Ravi Menon",
        "doctor_specialty": "Functional GI & IBS Specialist",
        "consultation_type": "virtual",
        "clinic_name": None,
        "date": "2026-05-02",
        "status": "active",
        "notes": "For nausea episodes. Prescribed via video call follow-up after Gut Pulse flagged abnormal scan (Score: 38). Red flags detected: metallic tinkling sounds.",
    },
]


@app.get("/profile")
async def get_profile(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Returns full patient profile: info, appointments, and prescriptions."""
    user_id = current_user["user_id"]

    appointments_db = db.query(Appointment).filter(Appointment.user_id == user_id).order_by(Appointment.booked_at.desc()).all()
    appointments = [
        {"status": a.status, "provider": a.provider, "specialty": a.specialty, "time": a.time,
         "location": a.location, "confirmation_id": a.confirmation_id, "booked_at": a.booked_at.isoformat() if a.booked_at else "",
         "source": a.source, "consultation_type": a.consultation_type}
        for a in appointments_db
    ]

    prescriptions_db = db.query(Prescription).filter(Prescription.user_id == user_id).all()
    prescriptions = [
        {"id": f"RX-{p.id}", "medication": p.medication, "dosage": p.dosage, "duration": p.duration, "prescribed_by": p.prescribed_by,
         "doctor_specialty": p.doctor_specialty, "consultation_type": p.consultation_type,
         "clinic_name": p.clinic_name, "date": p.date, "status": "active", "notes": p.notes}
        for p in prescriptions_db
    ]

    # Show sample prescriptions if user has none yet
    if not prescriptions:
        prescriptions = SAMPLE_PRESCRIPTIONS

    scans = db.query(Scan).filter(Scan.user_id == user_id).order_by(Scan.timestamp.desc()).all()

    # Separate upcoming vs past appointments
    upcoming = [a for a in appointments if a.get("status") in ("auto_scheduled", "scheduled")]
    past = [a for a in appointments if a.get("status") not in ("auto_scheduled", "scheduled")]

    return {
        "user_id": user_id,
        "name": current_user["name"],
        "username": current_user["username"],
        "member_since": current_user.get("created_at", ""),
        "total_scans": len(scans),
        "latest_score": scans[0].score if scans else None,
        "upcoming_appointments": upcoming,
        "past_appointments": past,
        "prescriptions": prescriptions,
    }


@app.post("/schedule-appointment")
async def manual_schedule(current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Manual scheduling endpoint — used when patient opts in for routine triage."""
    user_id = current_user["user_id"]
    triage = {"auto_schedule": True, "slot_priority": "same_day"}
    appointment = find_ggastro_slot(triage, score=55)
    if appointment:
        # Record appointment
        db_appt = Appointment(
            id=f"APT-{uuid.uuid4().hex[:8].upper()}",
            user_id=user_id,
            status=appointment.get("status", "scheduled"),
            provider=appointment.get("provider"),
            specialty=appointment.get("specialty"),
            time=appointment.get("time"),
            location=appointment.get("location"),
            confirmation_id=appointment.get("confirmation_id"),
            booked_at=datetime.utcnow(),
            source="manual",
        )
        db.add(db_appt)
        db.commit()
        return appointment
    return {"status": "no_slots", "message": "No available slots. Clinic has been notified."}


# ── Callback Request ───────────────────────────────────────────────
class CallbackRequest(BaseModel):
    reason: str = "Abnormal gut score — patient requests doctor callback"
    phone: str = ""
    preferred_time: str = "As soon as possible"


@app.post("/request-callback")
async def request_callback(req: CallbackRequest, current_user: dict = Depends(get_current_user)):
    """Patient requests a callback from a GI doctor instead of an in-clinic visit."""
    return {
        "status": "callback_requested",
        "patient_name": current_user["name"],
        "reason": req.reason,
        "phone": req.phone or "On file",
        "preferred_time": req.preferred_time,
        "assigned_doctor": "Dr. Priya Sharma, IBD Specialist",
        "estimated_callback": "Within 2 hours",
        "confirmation_id": f"CB-{uuid.uuid4().hex[:8].upper()}",
    }


# ── Virtual Video Consultation ─────────────────────────────────────
VIRTUAL_DOCTORS = [
    {"name": "Dr. Priya Sharma", "specialty": "IBD Specialist", "available_in": "5 min", "rating": 4.9},
    {"name": "Dr. Ravi Menon", "specialty": "Functional GI & IBS", "available_in": "Now", "rating": 4.6},
    {"name": "Dr. Sarah Williams", "specialty": "General Gastroenterology", "available_in": "15 min", "rating": 4.7},
    {"name": "Dr. Ananya Patel", "specialty": "IBD & Crohn's", "available_in": "10 min", "rating": 4.8},
    {"name": "Dr. Meera Krishnan", "specialty": "GI Oncology", "available_in": "30 min", "rating": 4.9},
]


class VirtualConsultRequest(BaseModel):
    doctor_name: str = ""
    reason: str = "Follow-up on abnormal gut scan"
    preferred_time: str = "Now"


@app.get("/virtual-consult/doctors")
async def get_virtual_doctors(current_user: dict = Depends(get_current_user)):
    """List doctors available for virtual video consultation."""
    return {"doctors": VIRTUAL_DOCTORS}


@app.post("/virtual-consult/book")
async def book_virtual_consult(req: VirtualConsultRequest, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Book a virtual video consultation with a doctor."""
    user_id = current_user["user_id"]

    # Find the requested doctor or assign first available
    doctor = None
    if req.doctor_name:
        doctor = next((d for d in VIRTUAL_DOCTORS if d["name"] == req.doctor_name), None)
    if not doctor:
        doctor = VIRTUAL_DOCTORS[1]  # Dr. Ravi Menon (available now)

    session_id = f"VC-{uuid.uuid4().hex[:8].upper()}"
    meeting_link = f"https://gutpulse.health/video/{session_id.lower()}"

    # Determine scheduling time based on patient preference
    if req.preferred_time.lower() == "now":
        available_in = doctor["available_in"]
        time_label = f"Virtual — {doctor['available_in']}"
    else:
        available_in = req.preferred_time
        time_label = f"Virtual — Scheduled for {req.preferred_time}"

    # Record as appointment in database
    db_appt = Appointment(
        id=f"APT-{uuid.uuid4().hex[:8].upper()}",
        user_id=user_id,
        status="scheduled",
        provider=doctor["name"],
        specialty=doctor["specialty"],
        time=time_label,
        location="Video Call",
        confirmation_id=session_id,
        booked_at=datetime.utcnow(),
        source="virtual",
        consultation_type="virtual",
        preferred_time=req.preferred_time,
    )
    db.add(db_appt)
    db.commit()

    return {
        "status": "virtual_scheduled",
        "doctor": doctor["name"],
        "specialty": doctor["specialty"],
        "available_in": available_in,
        "session_id": session_id,
        "meeting_link": meeting_link,
        "preferred_time": req.preferred_time,
        "message": f"Video consultation with {doctor['name']} — {'join now' if req.preferred_time.lower() == 'now' else 'scheduled for ' + req.preferred_time}",
        "can_prescribe": True,
        "notes": "The doctor can prescribe medications during the virtual visit. Prescriptions will appear in your profile.",
    }


# ── AI GI Health Chat ──────────────────────────────────────────────
class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    context: Optional[str] = None  # Optional last scan result as context


def get_available_slots() -> list[dict]:
    """Get currently available gGastro appointment slots."""
    available = []
    for provider in GGASTRO_PROVIDERS:
        for slot in GGASTRO_SLOTS:
            if slot["available"]:
                available.append({
                    "time": slot["time"],
                    "provider": provider["name"],
                    "specialty": provider["specialty"],
                    "location": provider["location"],
                })
    # Return unique slots (first provider match per time)
    seen_times = set()
    unique_slots = []
    for s in available:
        if s["time"] not in seen_times:
            seen_times.add(s["time"])
            unique_slots.append(s)
    return unique_slots[:5]  # Max 5 options


def book_slot_by_time(time_str: str) -> Optional[dict]:
    """Book a specific slot by time string."""
    for slot in GGASTRO_SLOTS:
        if slot["available"] and time_str.lower() in slot["time"].lower():
            slot["available"] = False
            # Find a provider
            provider = GGASTRO_PROVIDERS[2]  # Default general GI
            return {
                "status": "scheduled",
                "provider": provider["name"],
                "specialty": provider["specialty"],
                "time": slot["time"],
                "location": provider["location"],
                "confirmation_id": f"GP-{uuid.uuid4().hex[:8].upper()}",
                "category": "Colonoscopy",
                "sub_category": "Bowel Analysis",
            }
    return None


class ChatScheduleConfirm(BaseModel):
    time: str


@app.post("/chat/schedule")
async def chat_schedule(req: ChatScheduleConfirm, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    """Book a specific slot chosen via chat interface."""
    user_id = current_user["user_id"]
    result = book_slot_by_time(req.time)
    if result:
        db_appt = Appointment(
            id=f"APT-{uuid.uuid4().hex[:8].upper()}",
            user_id=user_id,
            status=result.get("status", "scheduled"),
            provider=result.get("provider"),
            specialty=result.get("specialty"),
            time=result.get("time"),
            location=result.get("location"),
            confirmation_id=result.get("confirmation_id"),
            booked_at=datetime.utcnow(),
            source="chat",
        )
        db.add(db_appt)
        db.commit()
        return result
    return {"status": "unavailable", "message": "That slot is no longer available. Please try another time."}


@app.get("/chat/available-slots")
async def chat_available_slots(current_user: dict = Depends(get_current_user)):
    """Return available appointment slots for the chat scheduling flow."""
    slots = get_available_slots()
    return {"slots": slots}


@app.get("/chat/doctors")
async def chat_doctors(specialty: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Return available doctors, optionally filtered by specialty keyword."""
    if specialty:
        keyword = specialty.lower()
        matches = [p for p in GGASTRO_PROVIDERS if p["available"] and keyword in p["specialty"].lower()]
    else:
        matches = [p for p in GGASTRO_PROVIDERS if p["available"]]
    return {"doctors": matches}


@app.post("/chat")
async def chat(req: ChatRequest, current_user: dict = Depends(get_current_user)):
    """AI GI Health Chat — answers gut health questions using Llama 3.3 via Groq."""
    client = get_client()

    # Check if user is asking to schedule
    last_user_msg = ""
    for msg in reversed(req.messages):
        if msg.role == "user":
            last_user_msg = msg.content.lower()
            break

    scheduling_keywords = ["schedule", "book", "appointment", "slot", "visit", "see a doctor", "book a slot", "clinic"]
    wants_scheduling = any(kw in last_user_msg for kw in scheduling_keywords)

    # Check if user is asking about doctors/specialists
    doctor_keywords = ["doctor", "specialist", "another doctor", "different doctor", "recommend a doctor",
                       "which doctor", "prescribe", "second opinion", "refer", "suggest a doctor",
                       "available doctors", "who can", "ibs doctor", "ibd doctor", "liver", "hepat",
                       "motility", "pediatric", "functional"]
    wants_doctor = any(kw in last_user_msg for kw in doctor_keywords) and not wants_scheduling

    # If user is confirming a specific time (e.g., "book the 2:00 PM slot")
    confirming_keywords = ["book the", "confirm", "yes", "go with", "i'll take", "schedule the", "that one"]
    is_confirming = any(kw in last_user_msg for kw in confirming_keywords)

    # Check if user wants to book with a specific doctor
    doctor_booking_keywords = ["book with dr", "schedule with dr", "appointment with dr", "see dr"]
    wants_doctor_booking = any(kw in last_user_msg for kw in doctor_booking_keywords)

    if is_confirming:
        # Try to extract a time from the message and book it
        for slot in GGASTRO_SLOTS:
            if slot["available"] and slot["time"].lower().split(" ")[0] in last_user_msg:
                booked = book_slot_by_time(slot["time"])
                if booked:
                    return {
                        "role": "assistant",
                        "content": f"Done! Your appointment has been booked.\n\n**Confirmed Details:**\n- **Category:** Colonoscopy\n- **Sub-Category:** Bowel Analysis\n- **Time:** {booked['time']}\n- **Doctor:** {booked['provider']} ({booked['specialty']})\n- **Location:** {booked['location']}\n- **Confirmation ID:** `{booked['confirmation_id']}`\n\nYou'll receive a reminder before your visit. Is there anything else I can help with?",
                        "action": "appointment_booked",
                        "appointment": booked,
                    }

    # If user wants to book with a specific named doctor
    if wants_doctor_booking:
        matched_doctor = None
        for p in GGASTRO_PROVIDERS:
            if p["name"].lower().split(" ")[-1] in last_user_msg or p["name"].lower().split(".")[-1].strip().split(" ")[0] in last_user_msg:
                matched_doctor = p
                break
        if matched_doctor:
            available_slots = [s for s in GGASTRO_SLOTS if s["available"]]
            if available_slots:
                slots = [{"time": s["time"], "provider": matched_doctor["name"], "specialty": matched_doctor["specialty"], "location": matched_doctor["location"]} for s in available_slots[:4]]
                slot_text = "\n".join([f"- **{s['time']}** with {matched_doctor['name']}" for s in slots])
                return {
                    "role": "assistant",
                    "content": f"Great choice! Here are the available times with **{matched_doctor['name']}** ({matched_doctor['specialty']}):\n\n{slot_text}\n\nWhich time works for you?",
                    "action": "show_slots",
                    "slots": slots,
                }

    # If doctor recommendation intent detected, show available doctors
    if wants_doctor:
        # Try to match a specialty from the message
        specialty_map = {
            "ibs": "IBS", "ibd": "IBD", "liver": "Hepatology", "hepat": "Hepatology",
            "motility": "Motility", "pediatric": "Pediatric", "child": "Pediatric",
            "functional": "Functional", "general": "General",
        }
        matched_specialty = None
        for kw, spec in specialty_map.items():
            if kw in last_user_msg:
                matched_specialty = spec
                break

        if matched_specialty:
            doctors = [p for p in GGASTRO_PROVIDERS if p["available"] and matched_specialty.lower() in p["specialty"].lower()]
        else:
            doctors = [p for p in GGASTRO_PROVIDERS if p["available"]]

        if doctors:
            doc_text = "\n".join([f"- **{d['name']}** — {d['specialty']} ({d['experience']}) ⭐ {d['rating']} ({d.get('reviews', 0)} reviews)\n  📍 {d['location']} | 🗣️ {d.get('languages', 'English')}" for d in doctors])
            return {
                "role": "assistant",
                "content": f"Here are our available GI specialists:\n\n{doc_text}\n\nWould you like to book an appointment with any of them? Just say **\"Book with Dr. [name]\"** and I'll show you their available time slots.",
                "action": "show_doctors",
                "doctors": doctors,
            }

    # If scheduling intent detected, first show available doctors
    if wants_scheduling:
        doctors = [p for p in GGASTRO_PROVIDERS if p["available"]]
        if doctors:
            doc_text = "\n".join([f"- **{d['name']}** — {d['specialty']} ({d['experience']}) ⭐ {d['rating']} ({d.get('reviews', 0)} reviews)\n  📍 {d['location']} | 🗣️ {d.get('languages', 'English')}" for d in doctors])
            return {
                "role": "assistant",
                "content": f"I'd be happy to help you schedule an appointment! Here are our available GI specialists:\n\n{doc_text}\n\nPlease choose a doctor you'd like to see. Just say **\"Book with Dr. [name]\"** and I'll show you their available time slots.",
                "action": "show_doctors",
                "doctors": doctors,
            }
        else:
            return {
                "role": "assistant",
                "content": "I'd love to help schedule an appointment, but all doctors are currently unavailable. I can add you to the priority waitlist — would you like that, or would you prefer a doctor callback instead?",
                "action": None,
            }

    system_prompt = """You are Gut Pulse AI — a friendly and knowledgeable GI health assistant.

Your expertise:
- Explaining gut health scores and bowel sound analysis results in plain language
- Providing evidence-based dietary and lifestyle recommendations for IBS/IBD
- Answering questions about digestive health, symptoms, and when to seek care
- Interpreting scan results and trends
- Scheduling appointments — if the patient wants to book a visit, let them know you can help schedule one

Guidelines:
- Be warm, concise, and reassuring
- Use simple language (avoid heavy medical jargon unless asked)
- Always recommend consulting a doctor for serious symptoms
- If given scan context, reference it in your answers
- Keep responses to 2-4 sentences unless the user asks for detail
- Never diagnose — frame as "this may suggest" or "consider discussing with your GI doctor"
- If the user seems to need a follow-up, mention you can schedule an appointment for them
"""

    # Build messages for the LLM
    llm_messages = [{"role": "system", "content": system_prompt}]

    # If scan context is provided, inject it
    if req.context:
        llm_messages.append({
            "role": "system",
            "content": f"The patient's latest scan result: {req.context}",
        })

    # Add conversation messages
    for msg in req.messages:
        llm_messages.append({"role": msg.role, "content": msg.content})

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=llm_messages,
        temperature=0.6,
        max_tokens=500,
    )

    reply = response.choices[0].message.content.strip()
    return {"role": "assistant", "content": reply}
