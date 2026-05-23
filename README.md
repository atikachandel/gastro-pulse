# Gastro-Pulse

AI-powered gut health analysis using bowel sound auscultation via your iPhone.

## Architecture

- **Frontend:** React + Vite + Tailwind CSS + Framer Motion
- **Backend:** FastAPI + OpenAI Whisper + GPT-4o
- **Integration:** Mock gGastro scheduling agent

## Quick Start

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
cp .env.example .env         # Add your OpenAI API key
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Expose for iPhone (ngrok)

```bash
ngrok http 8000
```

Open the frontend URL on iPhone Safari, update the API URL to your ngrok endpoint.

## Demo Flow

1. Open app on iPhone 15
2. Hold phone to abdomen
3. Press "Initiate Scan"
4. Watch live oscilloscope waveform (30s)
5. AI analyzes bowel sounds
6. View Gut Activity Score + Agent Insights
7. If flare detected → mock gGastro scheduling trigger
