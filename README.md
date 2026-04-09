# 📄 Async Document Processing Workflow System

# 📄 Document Processor

## 🚀 Features
- Upload multiple documents
- View uploaded documents
- Retry failed processing
- Delete documents

## 🛠 Tech Stack
- Frontend: Next.js
- Backend: FastAPI

## 📌 Description
This project is a full-stack document processing system built using Next.js and FastAPI. 
It allows users to upload, view, retry, and delete documents. 
The frontend communicates with the backend through REST APIs.

## ▶️ Run Locally

### Backend
uvicorn main:app --reload

### Frontend
npm install
npm run dev

---

## 🗂️ Project Structure

```
project/
├── docker-compose.yml          ← Starts ALL services with one command
├── backend/
│   ├── main.py                 ← FastAPI web server (all API endpoints)
│   ├── worker.py               ← Celery background task worker
│   ├── models.py               ← PostgreSQL table definitions (SQLAlchemy)
│   ├── schemas.py              ← API request/response shapes (Pydantic)
│   ├── database.py             ← DB connection setup
│   ├── requirements.txt        ← Python dependencies
│   ├── Dockerfile              ← Builds the backend container
│   └── .env                    ← Environment variables (DB URL, Redis URL)
└── frontend/
    ├── pages/
    │   ├── index.tsx           ← Dashboard: upload + jobs table
    │   └── jobs/[id].tsx       ← Job detail: live progress + edit + export
    ├── api.ts                  ← All backend API calls in one place
    ├── styles/globals.css      ← Global styles
    ├── package.json
    ├── tsconfig.json
    └── Dockerfile
```

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        BROWSER                              │
│   Next.js (React + TypeScript)                              │
│   - Upload files  →  POST /upload                          │
│   - Watch progress  ←  GET /progress/{id}  (SSE stream)    │
│   - View/edit result  →  PUT /documents/{id}/result        │
│   - Finalize  →  POST /documents/{id}/finalize             │
│   - Export  →  GET /documents/{id}/export                  │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP
┌──────────────────────────▼──────────────────────────────────┐
│                      FastAPI (Python)                        │
│   - Receives uploads, saves to disk                         │
│   - Creates Document row in PostgreSQL                      │
│   - Dispatches Celery task  (fire-and-forget)               │
│   - SSE endpoint subscribes to Redis channel                │
└────────┬──────────────────────────────┬────────────────────┘
         │ SQL                          │ Redis Pub/Sub
┌────────▼────────┐            ┌────────▼────────────────────┐
│   PostgreSQL    │            │          Redis               │
│  documents      │            │  - Celery task queue         │
│  table          │            │  - progress:{job_id} channel │
└─────────────────┘            └────────┬────────────────────┘
                                        │ Celery picks up task
                               ┌────────▼────────────────────┐
                               │      Celery Worker           │
                               │  1. Parse document           │
                               │  2. Extract fields           │
                               │  3. Publish progress events  │
                               │     to Redis channel         │
                               │  4. Save result to DB        │
                               └─────────────────────────────┘
```

### Why this architecture?
- **FastAPI** handles the request-response cycle — responds in milliseconds
- **Celery** runs the slow processing work in a separate process
- **Redis** acts as both the Celery message queue AND the pub/sub bus for live progress
- **PostgreSQL** stores document metadata and final results permanently
- **SSE (Server-Sent Events)** streams progress from backend → browser in real time

---

## 🚀 Setup & Run Instructions

### Option A — Docker Compose (recommended, easiest)

**Prerequisites:** Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)

```bash
# 1. Clone / download the project
cd project

# 2. Start everything (PostgreSQL + Redis + Backend + Worker + Frontend)
docker-compose up --build

# 3. Open browser
#    Frontend:  http://localhost:3000
#    API docs:  http://localhost:8000/docs
```

That's it! All 5 services start together.

---

### Option B — Run locally without Docker

**Prerequisites:** Python 3.11+, Node 20+, PostgreSQL, Redis installed locally.

#### Backend setup
```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install Python packages
pip install -r requirements.txt

# Create a .env file (edit DB credentials if different)
cp .env .env.local
# Edit DATABASE_URL and REDIS_URL to point to localhost

# Start FastAPI server
uvicorn main:app --reload --port 8000

# In a NEW terminal — start Celery worker
source venv/bin/activate
celery -A worker.celery_app worker --loglevel=info
```

#### Frontend setup
```bash
cd frontend

# Install Node packages
npm install

# Start Next.js dev server
npm run dev
```

Open `http://localhost:3000`

---

## 📡 API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| POST | `/upload` | Upload one or more files |
| GET | `/documents` | List all documents (search, filter, sort) |
| GET | `/documents/{id}` | Get single document details |
| GET | `/progress/{id}` | SSE stream of live progress events |
| PUT | `/documents/{id}/result` | Update extracted result |
| POST | `/documents/{id}/finalize` | Lock/finalize the document |
| POST | `/documents/{id}/retry` | Retry a failed job |
| GET | `/documents/{id}/export?format=json\|csv` | Export result |
| GET | `/health` | Health check |

Full interactive docs: `http://localhost:8000/docs`

---

## 🔄 Document Processing Flow

Each uploaded document goes through these stages (published as Redis events):

```
job_queued
    ↓
job_started          (Worker picks up the task)
    ↓
document_parsing_started
    ↓
document_parsing_completed
    ↓
field_extraction_started
    ↓
field_extraction_completed
    ↓
storing_result
    ↓
job_completed  ✓   (or job_failed ✗)
```

---

## 🏆 Bonus Features Included

- ✅ Docker Compose setup
- ✅ Clean layered architecture (routes → service → worker → DB)
- ✅ Proper separation of sync API and async background execution
- ✅ Retry for failed jobs (idempotent — resets status and re-queues)
- ✅ File storage abstraction (UPLOAD_DIR env variable)

---

## ⚠️ Assumptions & Tradeoffs

- **Processing logic is simulated** — the assignment explicitly says this is fine. In production you'd plug in OCR, an LLM, or a parser here.
- **SSE instead of WebSocket** — simpler to implement, works perfectly for one-directional server→client streaming.
- **No auth** — kept out of scope as per the assignment. JWT auth would be a natural extension.
- **Single worker process** — Celery can scale to many workers; only one is used here for simplicity.
- **File storage is local disk** — in production, swap for S3 or GCS via the `UPLOAD_DIR` abstraction.

---

## 🛠️ Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js 14 + TypeScript | Modern React framework with SSR |
| Backend | FastAPI (Python) | Fast, auto-docs, async support |
| Database | PostgreSQL + SQLAlchemy | Reliable relational storage |
| Background | Celery | Industry-standard task queue |
| Messaging | Redis Pub/Sub | Low-latency event broadcasting |
| Progress | Server-Sent Events | Simple, native browser streaming |
| Deploy | Docker Compose | One-command setup |

---

## 📝 Note on AI Tools

This project was created with the assistance of Claude (Anthropic) as a learning resource for a beginner developer. The architecture, code structure, and all technical decisions are explained in detail throughout the source files via inline comments.
