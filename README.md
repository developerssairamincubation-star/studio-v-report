# VideoEval Studio

An AI-powered student video evaluation platform. Students submit video presentations; the platform transcribes them, analyses visual relevance, fact-checks the content, scores against a rubric using Google Gemini, and lets teachers review and publish final grades.

---

## Project Structure

```
studio_v_website/
├── backend/          # Express API + BullMQ workers (Node 20 / TypeScript)
└── frontend/         # Next.js 16 web app (React 19 / TypeScript)
```

---

## Prerequisites

Install these before doing anything else:

| Tool | Minimum version | Purpose |
|---|---|---|
| Node.js | 20 | Runtime for both projects |
| npm | 10 | Package manager |
| PostgreSQL | 15 | Primary database |
| Redis | 7 | Job queue (BullMQ) |
| FFmpeg | Any recent | Video frame extraction & transcoding |
| Docker + Docker Compose | Any recent | Optional — runs MinIO (local S3) and Flyway |

**FFmpeg** must be on your `PATH`. Verify with:
```bash
ffmpeg -version
```

---

## 1 — Database Setup (PostgreSQL)

The backend uses Flyway for schema migrations. Make sure PostgreSQL is running locally and create the database + user:

```sql
-- run as postgres superuser
CREATE USER admin WITH PASSWORD 'admin';
CREATE DATABASE videoeval OWNER admin;
GRANT ALL PRIVILEGES ON DATABASE videoeval TO admin;
```

### Run migrations

**Option A — Docker (recommended, no local Flyway install needed)**

```bash
cd backend
docker compose run --rm flyway
```

**Option B — Local Flyway CLI**

[Install Flyway CLI](https://documentation.red-gate.com/fd/command-line-184127404.html), then:

```bash
cd backend
npm run db:migrate
```

Both commands apply all migrations under `backend/flyway/migrations/` in order (V001 → V020) and seed the database with demo accounts on a fresh install.

### Seed credentials (development only — change before any real deployment)

| Role | Email | Password |
|---|---|---|
| Super Admin | `superadmin@videoeval.dev` | `VideoEval@SuperAdmin1` |
| Admin | `admin@demoschool.edu` | `VideoEval@Admin1` |
| Coordinator / Teacher | `teacher.coord@demoschool.edu` | `VideoEval@Teacher1` |
| Teacher | `teacher.math@demoschool.edu` | `VideoEval@Teacher1` |
| Student 1 | `student1@demoschool.edu` | `VideoEval@Student1` |
| Student 2 | `student2@demoschool.edu` | `VideoEval@Student1` |

---

## 2 — Local S3 Storage (MinIO)

File uploads (student videos, assignment attachments) go to an S3-compatible store. For local development, MinIO is used instead of AWS S3.

Start MinIO with Docker Compose (this also creates the required bucket automatically):

```bash
cd backend
docker compose up -d minio minio-setup
```

| Service | URL | Credentials |
|---|---|---|
| S3 API | `http://localhost:9000` | `minioadmin` / `minioadmin` |
| Web Console | `http://localhost:9001` | `minioadmin` / `minioadmin` |

The bucket `videoeval-media` is created automatically on first run.

> To use real AWS S3 instead, remove `AWS_S3_ENDPOINT` from `.env` and set real AWS credentials.

---

## 3 — Backend API

### Environment variables

Copy the example and edit as needed:

```bash
cd backend
cp .env .env.local   # or edit .env directly
```

The `.env` file already contains working defaults for local development. The only value you **must** supply to use AI evaluation is:

```env
GEMINI_API_KEY=your_google_gemini_api_key_here
```

Get a free key at [Google AI Studio](https://aistudio.google.com/app/apikey).

Key variables reference:

```env
PORT=3000                          # API listens on this port
CORS_ORIGIN=http://localhost:3001  # Must match frontend dev URL

DB_HOST=localhost
DB_PORT=5432
DB_NAME=videoeval
DB_USER=admin
DB_PASSWORD=admin

REDIS_URL=redis://localhost:6379

JWT_ACCESS_SECRET=<min 32 chars>
JWT_REFRESH_SECRET=<min 32 chars>

# Local MinIO (remove for real AWS)
AWS_S3_ENDPOINT=http://localhost:9000
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
AWS_S3_BUCKET=videoeval-media

AI_PROVIDER=gemini
GEMINI_API_KEY=<your key>
GEMINI_MODEL=gemini-2.5-flash

EMAIL_PROVIDER=nodemailer          # or resend
SMTP_HOST=smtp.gmail.com
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password
```

### Install dependencies

```bash
cd backend
npm install
```

### Start the API server

```bash
npm run dev
```

The API is available at `http://localhost:3000/api/v1`.

### Start the background workers

The evaluation pipeline and notification system run as **separate processes**. Open two additional terminal tabs:

```bash
# Terminal 2 — video evaluation worker (transcription → scoring → rubric)
cd backend
npm run worker:eval

# Terminal 3 — notification worker (emails on submission, grade, etc.)
cd backend
npm run worker:notify
```

Both workers must be running for end-to-end evaluation to work. They connect to the same Redis instance and PostgreSQL database as the API.

---

## 4 — Frontend

### Environment variables

The frontend connects to the API via a server-side URL and an optional public base URL. Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
```

No other frontend env vars are required for local development.

### Install dependencies

```bash
cd frontend
npm install
```

### Start the dev server

```bash
npm run dev
```

The web app is available at **`http://localhost:3001`**.

---

## 5 — Full Local Startup Checklist

Run through this in order every time you start the project from scratch:

```bash
# 1. Start PostgreSQL (ensure it's running as a system service or via your DB tool)

# 2. Start Redis
redis-server

# 3. Start MinIO (if not already running)
cd backend && docker compose up -d minio minio-setup

# 4. Run database migrations (first time, or after pulling new migrations)
cd backend && docker compose run --rm flyway

# 5. Start the API  (Terminal 1)
cd backend && npm run dev

# 6. Start the evaluation worker  (Terminal 2)
cd backend && npm run worker:eval

# 7. Start the notification worker  (Terminal 3)
cd backend && npm run worker:notify

# 8. Start the frontend  (Terminal 4)
cd frontend && npm run dev
```

Open `http://localhost:3001` and log in with any seed credential from the table above.

---

## 6 — Running Tests

### Backend

```bash
cd backend
npm test                    # all tests
npm run test:unit           # unit tests only
npm run test:integration    # integration tests only (requires live DB + Redis)
```

### Frontend

```bash
cd frontend
npm test                    # Vitest unit/component tests
npm run test:coverage       # with coverage report
npm run e2e                 # Playwright end-to-end tests
```

---

## 7 — Production Build

### Backend

```bash
cd backend
npm run build       # compiles TypeScript → dist/
npm start           # runs compiled output
```

Or build and run the Docker image:

```bash
cd backend
docker build -t videoeval-api .
docker run -p 3000:3000 --env-file .env videoeval-api
```

### Frontend

```bash
cd frontend
npm run build
npm start           # serves on port 3001
```

---

## 8 — Architecture Overview

```
Browser (port 3001)
  └── Next.js frontend
        └── REST calls → Express API (port 3000)
                            ├── PostgreSQL  (data)
                            ├── Redis       (BullMQ job queues)
                            ├── MinIO / S3  (video & attachment storage)
                            └── BullMQ workers
                                  ├── evaluationWorker  → Gemini AI
                                  └── notificationWorker → SMTP / Resend
```

### Key domains

| Domain | What it covers |
|---|---|
| Domain 1 | Institutions, users, authentication (JWT + refresh tokens) |
| Domain 2 | Classrooms, members, student invitations |
| Domain 3 | Assignments, rubric criteria, teacher attachments |
| Domain 4 | Student video submissions, upload flow |
| Domain 5 | AI evaluation pipeline, teacher grading, notifications |

---

## 9 — Useful Links (local dev)

| Service | URL |
|---|---|
| Frontend | http://localhost:3001 |
| API base | http://localhost:3000/api/v1 |
| API health | http://localhost:3000/api/v1/health |
| MinIO console | http://localhost:9001 |
| Redis (CLI) | `redis-cli ping` |
