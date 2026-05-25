# VideoEval — Backend Developer Guide
### Domains 4 & 5 · Video Submissions · AI Evaluation Pipeline · Grading · Notifications

> **Version:** 1.0  
> **Stack:** Node.js · Express.js · PostgreSQL 16 · Redis 7 · BullMQ · Flyway · Google Gemini API  
> **Prerequisite:** `VideoEval_Backend_TechSpec.md` v1.1 (Domains 1–3) — all patterns established there apply here.  
> **Scope:** Domain 4 (Video Submissions) · Domain 5 (AI Evaluation + Grading + Notifications)  
> **Last Updated:** May 2026

---

## Table of Contents

1. [Overview](#1-overview)
2. [New Project Structure](#2-new-project-structure)
3. [New Dependencies](#3-new-dependencies)
4. [New Environment Variables](#4-new-environment-variables)
5. [New Common Types](#5-new-common-types)
6. [Database — Domains 4 & 5](#6-database--domains-4--5)
   - 6.1 [submissions](#61-submissions)
   - 6.2 [evaluation_results](#62-evaluation_results)
   - 6.3 [teacher_grades](#63-teacher_grades)
   - 6.4 [notifications](#64-notifications)
   - 6.5 [Migration Files V014–V018](#65-migration-files-v014v018)
7. [Domain 4 — Video Submissions](#7-domain-4--video-submissions)
   - 7.1 [Submission Lifecycle](#71-submission-lifecycle)
   - 7.2 [submissions.schema.ts](#72-submissionsschema)
   - 7.3 [submissions.repository.ts](#73-submissionsrepository)
   - 7.4 [submissions.service.ts](#74-submissionsservice)
   - 7.5 [submissions.controller.ts](#75-submissionscontroller)
   - 7.6 [submissions.router.ts](#76-submissionsrouter)
   - 7.7 [API Endpoints — Submissions](#77-api-endpoints--submissions)
8. [Domain 5A — AI Evaluation Pipeline](#8-domain-5a--ai-evaluation-pipeline)
   - 8.1 [AI Provider Abstraction Layer](#81-ai-provider-abstraction-layer)
   - 8.2 [GeminiProvider Implementation](#82-geminiprovider-implementation)
   - 8.3 [LocalProvider Shell](#83-localprovider-shell)
   - 8.4 [BullMQ Queues Setup](#84-bullmq-queues-setup)
   - 8.5 [Evaluation Worker](#85-evaluation-worker)
   - 8.6 [evaluations.repository.ts](#86-evaluationsrepository)
   - 8.7 [evaluations.service.ts + controller + router](#87-evaluationsservice--controller--router)
   - 8.8 [API Endpoints — Evaluations](#88-api-endpoints--evaluations)
9. [Domain 5B — Teacher Grading](#9-domain-5b--teacher-grading)
   - 9.1 [Grading Workflow](#91-grading-workflow)
   - 9.2 [grades.schema.ts](#92-gradesschema)
   - 9.3 [grades.repository.ts](#93-gradesrepository)
   - 9.4 [grades.service.ts](#94-gradesservice)
   - 9.5 [grades.controller.ts + router](#95-gradescontroller--router)
   - 9.6 [API Endpoints — Grades](#96-api-endpoints--grades)
10. [Domain 5C — Notifications](#10-domain-5c--notifications)
    - 10.1 [Notification Taxonomy](#101-notification-taxonomy)
    - 10.2 [notifications.repository.ts](#102-notificationsrepository)
    - 10.3 [Notification Worker](#103-notification-worker)
    - 10.4 [notifications.controller.ts + router](#104-notificationscontroller--router)
    - 10.5 [New Email Templates](#105-new-email-templates)
    - 10.6 [API Endpoints — Notifications](#106-api-endpoints--notifications)
11. [Updated app.ts](#11-updated-appts)
12. [Testing Strategy](#12-testing-strategy)
13. [Appendix — Full API Endpoint Map (Domains 4–5)](#13-appendix--full-api-endpoint-map-domains-45)

---

## 1. Overview

Domains 4 and 5 complete the core AI evaluation loop:

| Domain | What it builds | Who interacts |
|---|---|---|
| **Domain 4** | Student video submission: S3 upload flow, submission record, status tracking | Student, BullMQ queue |
| **Domain 5A** | AI evaluation pipeline: BullMQ worker, Gemini calls, result storage | Internal worker (automatic) |
| **Domain 5B** | Teacher grading: review AI scores, approve or override, publish grade to student | Teacher / Coordinator |
| **Domain 5C** | Notifications: in-app + email alerts on key events | All roles |

The implementation follows the **exact same layered pattern** as Domains 1–3:

```
Router → Controller (asyncHandler) → Service (business logic + error throwing) → Repository (raw SQL)
```

Every new module lives under `src/modules/<domain>/`. Workers and AI services go under `src/workers/` and `src/services/ai/` respectively.

---

## 2. New Project Structure

Add the following to the existing project tree (additions only):

```
src/
├── modules/
│   ├── submissions/
│   │   ├── submissions.router.ts
│   │   ├── submissions.controller.ts
│   │   ├── submissions.service.ts
│   │   ├── submissions.repository.ts
│   │   └── submissions.schema.ts
│   │
│   ├── evaluations/
│   │   ├── evaluations.router.ts
│   │   ├── evaluations.controller.ts
│   │   ├── evaluations.service.ts
│   │   └── evaluations.repository.ts
│   │
│   ├── grades/
│   │   ├── grades.router.ts
│   │   ├── grades.controller.ts
│   │   ├── grades.service.ts
│   │   ├── grades.repository.ts
│   │   └── grades.schema.ts
│   │
│   └── notifications/
│       ├── notifications.router.ts
│       ├── notifications.controller.ts
│       ├── notifications.service.ts
│       └── notifications.repository.ts
│
├── services/
│   └── ai/
│       ├── types.ts                      # Provider interface contracts
│       ├── providerFactory.ts            # Returns active provider by env var
│       └── providers/
│           ├── geminiProvider.ts         # Gemini 2.0 Flash implementation
│           └── localProvider.ts          # Shell for future local model
│
├── queues/
│   ├── evaluation.queue.ts               # BullMQ evaluation queue singleton
│   └── notification.queue.ts            # BullMQ notification queue singleton
│
└── workers/
    ├── evaluationWorker.ts               # Main AI pipeline worker
    └── notificationWorker.ts            # Email + in-app notification worker

migrations/
├── V014__domain4_submissions.sql
├── V015__domain5_evaluation_results.sql
├── V016__domain5_teacher_grades.sql
├── V017__domain5_notifications.sql
└── V018__indexes_domains4_5.sql
```

---

## 3. New Dependencies

Run from `backend/`:

```bash
npm install bullmq @google/generative-ai fluent-ffmpeg
npm install --save-dev @types/fluent-ffmpeg @ffmpeg-installer/ffmpeg
```

| Package | Purpose |
|---|---|
| `bullmq` | Redis-backed job queue for the AI evaluation pipeline |
| `@google/generative-ai` | Google Gemini SDK for transcription, frame analysis, rubric scoring |
| `fluent-ffmpeg` | Video frame extraction (runs `ffprobe` + `ffmpeg` on the server) |
| `@ffmpeg-installer/ffmpeg` | Bundles ffmpeg binary — avoids system-level dependency |

Add to `package.json` scripts:
```json
"worker:eval": "tsx src/workers/evaluationWorker.ts",
"worker:notify": "tsx src/workers/notificationWorker.ts"
```

---

## 4. New Environment Variables

Add these to `.env` (and `.env.example`):

```bash
# === AI Provider ===
AI_PROVIDER=gemini                          # gemini | local  (switch without code changes)
GEMINI_API_KEY=<your-gemini-api-key>

# === Submission Limits ===
MAX_VIDEO_SIZE_MB=500                       # Enforced in S3 pre-sign policy + validation
VIDEO_ALLOWED_FORMATS=video/mp4,video/webm,video/quicktime

# === BullMQ (uses the existing REDIS_URL) ===
EVAL_QUEUE_CONCURRENCY=3                    # Parallel evaluation jobs
EVAL_RATE_MAX=10                            # Max jobs per EVAL_RATE_WINDOW_MS
EVAL_RATE_WINDOW_MS=60000

# === Notification Queue ===
NOTIFY_QUEUE_CONCURRENCY=5

# === Local AI Provider (Phase 3 — leave blank for now) ===
VLLM_BASE_URL=http://localhost:8000/v1
WHISPER_BASE_URL=http://localhost:8001
```

Add these keys to `src/config/app.config.ts` following the existing pattern of `z.string()` / `z.coerce.number()` environment parsing.

---

## 5. New Common Types

Extend `src/shared/types/common.types.ts` with:

```typescript
// Append to existing common.types.ts

export type SubmissionStatus =
  | 'pending'      // record created, awaiting S3 upload confirm
  | 'queued'       // confirm received, added to BullMQ
  | 'transcribing' // worker: extracting audio + running Gemini transcription
  | 'analyzing'    // worker: extracting frames + running visual analysis
  | 'scoring'      // worker: running rubric evaluation against transcript
  | 'evaluated'    // worker: all scores saved to evaluation_results
  | 'graded'       // teacher has published a final grade
  | 'failed';      // worker encountered an unrecoverable error

export type NotificationType =
  | 'submission_received'   // → student: "Your submission was received"
  | 'evaluation_complete'   // → teacher: "AI evaluation ready for [Student]"
  | 'grade_published';      // → student: "Your grade has been published"
```

---

## 6. Database — Domains 4 & 5

### 6.1 `submissions`

```sql
-- V014__domain4_submissions.sql
CREATE TABLE submissions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id     UUID        NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- S3 storage
  s3_key            TEXT        NOT NULL,
  file_size_bytes   BIGINT,
  duration_seconds  INT,
  mime_type         TEXT,

  -- Status machine
  status            TEXT        NOT NULL DEFAULT 'pending'
                                CHECK (status IN (
                                  'pending','queued','transcribing',
                                  'analyzing','scoring','evaluated','graded','failed'
                                )),
  error_message     TEXT,
  retry_count       INT         NOT NULL DEFAULT 0,

  -- Timestamps
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  evaluated_at      TIMESTAMPTZ,
  graded_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One active submission per student per assignment.
-- Relaxed when assignment.allow_resubmission = true by soft-archiving the old submission.
CREATE UNIQUE INDEX uq_submissions_active
  ON submissions (assignment_id, student_id)
  WHERE status NOT IN ('failed');

-- updated_at trigger (reuse existing shared function)
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON submissions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

### 6.2 `evaluation_results`

```sql
-- V015__domain5_evaluation_results.sql
CREATE TABLE evaluation_results (
  id                        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id             UUID        NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,

  -- Raw AI outputs
  transcript                TEXT,
  content_relevance_score   DECIMAL(5,2),   -- 0.00–100.00
  factual_accuracy_score    DECIMAL(5,2),
  visual_relevance_score    DECIMAL(5,2),
  composite_score           DECIMAL(5,2),   -- weighted average of the three
  final_marks               DECIMAL(6,2),   -- composite mapped to assignment.total_marks
  rubric_breakdown          JSONB,          -- per-criterion scores from AI (see shape below)
  ai_feedback               TEXT,           -- overall narrative from Gemini
  model_used                TEXT,           -- e.g. "gemini-2.0-flash" or "qwen2.5-vl-7b"

  -- Audit
  evaluated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- rubric_breakdown JSONB shape:
-- [
--   { "criterion_id": "<uuid>", "name": "...", "weight": 40, "score": 78, "feedback": "..." },
--   ...
-- ]
```

### 6.3 `teacher_grades`

```sql
-- V016__domain5_teacher_grades.sql
CREATE TABLE teacher_grades (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id     UUID        NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
  teacher_id        UUID        NOT NULL REFERENCES users(id),

  final_marks       DECIMAL(6,2) NOT NULL,
  teacher_notes     TEXT,
  override_reason   TEXT,           -- required when deviation from AI score > 20%

  -- Flag approved AI scores vs teacher overrides
  is_ai_approved    BOOLEAN     NOT NULL DEFAULT FALSE,

  -- Training data export flag (Phase 4 fine-tuning)
  export_for_training BOOLEAN   NOT NULL DEFAULT TRUE,

  graded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_teacher_grades_updated_at
  BEFORE UPDATE ON teacher_grades
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

### 6.4 `notifications`

```sql
-- V017__domain5_notifications.sql
CREATE TABLE notifications (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          TEXT        NOT NULL
                            CHECK (type IN (
                              'submission_received','evaluation_complete','grade_published'
                            )),
  title         TEXT        NOT NULL,
  body          TEXT        NOT NULL,
  metadata      JSONB,              -- e.g. { submissionId, assignmentId, classroomId }
  is_read       BOOLEAN     NOT NULL DEFAULT FALSE,
  read_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 6.5 Migration Files V014–V018

```sql
-- V018__indexes_domains4_5.sql
CREATE INDEX idx_submissions_assignment  ON submissions (assignment_id);
CREATE INDEX idx_submissions_student     ON submissions (student_id);
CREATE INDEX idx_submissions_status      ON submissions (status);
CREATE INDEX idx_eval_results_submission ON evaluation_results (submission_id);
CREATE INDEX idx_grades_submission       ON teacher_grades (submission_id);
CREATE INDEX idx_grades_teacher          ON teacher_grades (teacher_id);
CREATE INDEX idx_notifications_user      ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread    ON notifications (user_id) WHERE is_read = FALSE;
```

---

## 7. Domain 4 — Video Submissions

### 7.1 Submission Lifecycle

```
Student clicks "Upload Video"
  ↓
POST /assignments/:id/submissions/upload-url
  → Creates submission record (status: 'pending')
  → Returns { submissionId, uploadUrl, s3Key, expiresIn: 7200 }
  ↓
Browser PUTs file directly to S3 (progress tracked via XHR onprogress)
  ↓
POST /assignments/:id/submissions/:sid/confirm
  → Validates: checks submission is 'pending' + belongs to the calling student
  → Sets status: 'queued', enqueues to BullMQ evaluation queue
  → Returns updated submission object
  ↓
Worker picks up job (async — student polls GET /submissions/:sid for status)
  ↓ (status transitions: queued → transcribing → analyzing → scoring → evaluated)
Teacher reviews evaluation → grades → status: 'graded'
```

**Re-submission rule:** If `assignment.allow_resubmission = true` and the student already has a submission, the old submission's status is set to `'failed'` (effectively archiving it from the unique index) before the new upload URL is issued.

### 7.2 `submissions.schema.ts`

```typescript
// src/modules/submissions/submissions.schema.ts
import { z } from 'zod';

export const submissionIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const submissionByAssignmentParamsSchema = z.object({
  assignmentId: z.string().uuid(),
});

export const submissionConfirmParamsSchema = z.object({
  assignmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
});

export const uploadUrlRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(['video/mp4', 'video/webm', 'video/quicktime']),
  fileSizeBytes: z.number().int().positive().max(500 * 1024 * 1024), // 500MB
});

export const listSubmissionsQuerySchema = z.object({
  limit:  z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  status: z.enum(['pending','queued','transcribing','analyzing',
                  'scoring','evaluated','graded','failed']).optional(),
});
```

### 7.3 `submissions.repository.ts`

```typescript
// src/modules/submissions/submissions.repository.ts
import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';
import type { SubmissionStatus } from '../../shared/types/common.types';

type Queryable = PoolClient | typeof pool;
const db = (c?: Queryable) => c ?? pool;

export interface SubmissionRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  s3Key: string;
  fileSizeBytes: number | null;
  durationSeconds: number | null;
  mimeType: string | null;
  status: SubmissionStatus;
  errorMessage: string | null;
  retryCount: number;
  submittedAt: Date;
  evaluatedAt: Date | null;
  gradedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Joined fields
  studentName?: string;
  studentEmail?: string;
}

const BASE_SELECT = `
  SELECT
    s.id,
    s.assignment_id     AS "assignmentId",
    s.student_id        AS "studentId",
    s.s3_key            AS "s3Key",
    s.file_size_bytes   AS "fileSizeBytes",
    s.duration_seconds  AS "durationSeconds",
    s.mime_type         AS "mimeType",
    s.status,
    s.error_message     AS "errorMessage",
    s.retry_count       AS "retryCount",
    s.submitted_at      AS "submittedAt",
    s.evaluated_at      AS "evaluatedAt",
    s.graded_at         AS "gradedAt",
    s.created_at        AS "createdAt",
    s.updated_at        AS "updatedAt",
    u.full_name         AS "studentName",
    u.email             AS "studentEmail"
  FROM submissions s
  JOIN users u ON u.id = s.student_id
`;

export async function findActiveSubmissionByStudent(
  assignmentId: string,
  studentId: string,
  client?: Queryable,
): Promise<SubmissionRecord | null> {
  const { rows } = await db(client).query(
    `${BASE_SELECT}
     WHERE s.assignment_id = $1 AND s.student_id = $2
       AND s.status NOT IN ('failed')
     LIMIT 1`,
    [assignmentId, studentId],
  );
  return rows[0] ?? null;
}

export async function insertSubmission(
  params: {
    assignmentId: string;
    studentId: string;
    s3Key: string;
    mimeType: string;
  },
  client?: Queryable,
): Promise<SubmissionRecord> {
  const { rows } = await db(client).query(
    `INSERT INTO submissions (assignment_id, student_id, s3_key, mime_type)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [params.assignmentId, params.studentId, params.s3Key, params.mimeType],
  );
  return rows[0];
}

export async function updateSubmissionStatus(
  id: string,
  status: SubmissionStatus,
  extras: { errorMessage?: string; evaluatedAt?: Date; gradedAt?: Date } = {},
  client?: Queryable,
): Promise<SubmissionRecord | null> {
  const { rows } = await db(client).query(
    `UPDATE submissions SET
       status        = $2,
       error_message = COALESCE($3, error_message),
       evaluated_at  = COALESCE($4, evaluated_at),
       graded_at     = COALESCE($5, graded_at),
       updated_at    = NOW()
     WHERE id = $1
     RETURNING *`,
    [id, status, extras.errorMessage ?? null, extras.evaluatedAt ?? null, extras.gradedAt ?? null],
  );
  return rows[0] ?? null;
}

export async function archiveOldSubmissions(
  assignmentId: string,
  studentId: string,
  client?: Queryable,
): Promise<void> {
  await db(client).query(
    `UPDATE submissions
     SET status = 'failed', error_message = 'superseded_by_resubmission', updated_at = NOW()
     WHERE assignment_id = $1 AND student_id = $2 AND status NOT IN ('failed')`,
    [assignmentId, studentId],
  );
}

export async function findSubmissionById(
  id: string,
  client?: Queryable,
): Promise<SubmissionRecord | null> {
  const { rows } = await db(client).query(
    `${BASE_SELECT} WHERE s.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listSubmissionsByAssignment(
  assignmentId: string,
  params: { limit: number; offset: number; status?: string },
): Promise<{ rows: SubmissionRecord[]; total: number }> {
  const conditions = ['s.assignment_id = $1'];
  const values: unknown[] = [assignmentId];
  let idx = 2;

  if (params.status) {
    conditions.push(`s.status = $${idx++}`);
    values.push(params.status);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const [dataResult, countResult] = await Promise.all([
    pool.query(
      `${BASE_SELECT} ${where}
       ORDER BY s.submitted_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...values, params.limit, params.offset],
    ),
    pool.query(
      `SELECT COUNT(*) FROM submissions s ${where}`,
      values,
    ),
  ]);

  return { rows: dataResult.rows, total: parseInt(countResult.rows[0].count, 10) };
}

export async function updateSubmissionRetryCount(
  id: string,
  client?: Queryable,
): Promise<void> {
  await db(client).query(
    `UPDATE submissions SET retry_count = retry_count + 1, updated_at = NOW() WHERE id = $1`,
    [id],
  );
}
```

### 7.4 `submissions.service.ts`

```typescript
// src/modules/submissions/submissions.service.ts
import { buildSubmissionS3Key, createUploadUrl } from '../../config/s3.config';
import { withTransaction } from '../../db/transaction';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { countActiveStudents } from '../classroom-members/members.repository';
import { evaluationQueue } from '../../queues/evaluation.queue';
import {
  archiveOldSubmissions,
  findActiveSubmissionByStudent,
  findSubmissionById,
  insertSubmission,
  listSubmissionsByAssignment,
  updateSubmissionStatus,
} from './submissions.repository';

// ── Request pre-signed upload URL ───────────────────────────────────────────

export async function requestSubmissionUploadUrl(
  actor: AuthenticatedUser,
  assignmentId: string,
  payload: { fileName: string; mimeType: string; fileSizeBytes: number },
) {
  if (actor.role !== 'student') {
    throw new ForbiddenError('Only students can submit videos');
  }

  const assignment = await findAssignmentById(assignmentId);
  if (!assignment) throw new NotFoundError('Assignment not found');
  if (assignment.status !== 'published') {
    throw new BadRequestError('Assignment is not accepting submissions');
  }
  if (new Date() > new Date(assignment.deadline)) {
    throw new BadRequestError('The submission deadline has passed');
  }

  // Check for existing active submission
  const existing = await findActiveSubmissionByStudent(assignmentId, actor.id);
  if (existing && !assignment.allowResubmission) {
    throw new BadRequestError('You have already submitted for this assignment');
  }

  return withTransaction(async (client) => {
    if (existing && assignment.allowResubmission) {
      await archiveOldSubmissions(assignmentId, actor.id, client);
    }

    const s3Key = buildSubmissionS3Key({
      institutionId: actor.institutionId!,
      assignmentId,
      studentId: actor.id,
      fileName: payload.fileName,
    });

    const submission = await insertSubmission(
      { assignmentId, studentId: actor.id, s3Key, mimeType: payload.mimeType },
      client,
    );

    const { uploadUrl, expiresIn } = await createUploadUrl({
      key: s3Key,
      mimeType: payload.mimeType,
      maxBytes: payload.fileSizeBytes,
    });

    return { submissionId: submission.id, uploadUrl, s3Key, expiresIn };
  });
}

// ── Confirm S3 upload + enqueue evaluation ──────────────────────────────────

export async function confirmSubmissionUpload(
  actor: AuthenticatedUser,
  assignmentId: string,
  submissionId: string,
) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) throw new NotFoundError('Submission not found');
  if (submission.assignmentId !== assignmentId) throw new NotFoundError('Submission not found');
  if (submission.studentId !== actor.id) throw new ForbiddenError('Access denied');
  if (submission.status !== 'pending') {
    throw new BadRequestError('Submission has already been confirmed');
  }

  const updated = await updateSubmissionStatus(submissionId, 'queued');

  // Enqueue for AI evaluation
  await evaluationQueue.add('evaluate', { submissionId }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 60_000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  });

  return updated;
}

// ── Get single submission detail ─────────────────────────────────────────────

export async function getSubmissionDetail(
  actor: AuthenticatedUser,
  submissionId: string,
) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) throw new NotFoundError('Submission not found');

  // Students can only view their own
  if (actor.role === 'student' && submission.studentId !== actor.id) {
    throw new ForbiddenError('Access denied');
  }

  return submission;
}

// ── List all submissions for an assignment (teacher/coordinator/admin) ────────

export async function listAssignmentSubmissions(
  actor: AuthenticatedUser,
  assignmentId: string,
  params: { limit: number; offset: number; status?: string },
) {
  if (actor.role === 'student') throw new ForbiddenError('Access denied');

  const assignment = await findAssignmentById(assignmentId);
  if (!assignment) throw new NotFoundError('Assignment not found');

  return listSubmissionsByAssignment(assignmentId, params);
}

// ── Student: get own submission for an assignment ────────────────────────────

export async function getMySubmission(
  actor: AuthenticatedUser,
  assignmentId: string,
) {
  if (actor.role !== 'student') throw new ForbiddenError('Students only');
  return findActiveSubmissionByStudent(assignmentId, actor.id);
}
```

### 7.5 `submissions.controller.ts`

```typescript
// src/modules/submissions/submissions.controller.ts
import type { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import { paginationParams } from '../../shared/utils/pagination.util';
import * as submissionsService from './submissions.service';

export const requestUploadUrl = asyncHandler(async (req: Request, res: Response) => {
  const result = await submissionsService.requestSubmissionUploadUrl(
    req.user!,
    req.params.assignmentId,
    req.body,
  );
  return sendSuccess(res, result, 201);
});

export const confirmUpload = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.confirmSubmissionUpload(
    req.user!,
    req.params.assignmentId,
    req.params.submissionId,
  );
  return sendSuccess(res, submission);
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.getSubmissionDetail(req.user!, req.params.id);
  return sendSuccess(res, submission);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { limit, offset } = paginationParams(req.query as Record<string, string>);
  const result = await submissionsService.listAssignmentSubmissions(
    req.user!,
    req.params.assignmentId,
    { limit, offset, status: req.query.status as string | undefined },
  );
  return sendSuccess(res, result.rows, 200, {
    total: result.total,
    limit,
    offset,
    hasMore: offset + result.rows.length < result.total,
  });
});

export const mySubmission = asyncHandler(async (req: Request, res: Response) => {
  const submission = await submissionsService.getMySubmission(req.user!, req.params.assignmentId);
  return sendSuccess(res, submission ?? null);
});
```

### 7.6 `submissions.router.ts`

```typescript
// src/modules/submissions/submissions.router.ts
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as ctrl from './submissions.controller';
import {
  listSubmissionsQuerySchema,
  submissionByAssignmentParamsSchema,
  submissionConfirmParamsSchema,
  submissionIdParamsSchema,
  uploadUrlRequestSchema,
} from './submissions.schema';

export const submissionsRouter = Router();

// Student: request pre-signed upload URL + create submission record
submissionsRouter.post(
  '/assignments/:assignmentId/submissions/upload-url',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema, body: uploadUrlRequestSchema }),
  ctrl.requestUploadUrl,
);

// Student: confirm S3 upload complete → queues evaluation
submissionsRouter.post(
  '/assignments/:assignmentId/submissions/:submissionId/confirm',
  authenticate,
  validate({ params: submissionConfirmParamsSchema }),
  ctrl.confirmUpload,
);

// Student: get own current submission for an assignment
submissionsRouter.get(
  '/assignments/:assignmentId/submissions/mine',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema }),
  ctrl.mySubmission,
);

// Teacher/Coordinator/Admin: list all submissions for an assignment
submissionsRouter.get(
  '/assignments/:assignmentId/submissions',
  authenticate,
  validate({ params: submissionByAssignmentParamsSchema, query: listSubmissionsQuerySchema }),
  ctrl.list,
);

// Any role (scoped by service): get single submission detail
submissionsRouter.get(
  '/submissions/:id',
  authenticate,
  validate({ params: submissionIdParamsSchema }),
  ctrl.detail,
);
```

### 7.7 API Endpoints — Submissions

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/assignments/:id/submissions/upload-url` | `student` | Create submission record + get pre-signed S3 PUT URL |
| `POST` | `/assignments/:id/submissions/:sid/confirm` | `student` | Confirm S3 upload complete; enqueues evaluation |
| `GET` | `/assignments/:id/submissions/mine` | `student` | Get own active submission for an assignment |
| `GET` | `/assignments/:id/submissions` | `staff, admin, super_admin` | List all student submissions (paginated, filterable by status) |
| `GET` | `/submissions/:id` | all (student: own only) | Submission detail with current status |

**Request/Response shapes:**

`POST /assignments/:id/submissions/upload-url` body:
```json
{ "fileName": "my-presentation.mp4", "mimeType": "video/mp4", "fileSizeBytes": 52428800 }
```
Response `201`:
```json
{
  "success": true,
  "data": {
    "submissionId": "<uuid>",
    "uploadUrl": "https://s3.amazonaws.com/...",
    "s3Key": "institutions/<iid>/assignments/<aid>/students/<sid>/...",
    "expiresIn": 7200
  }
}
```

`GET /assignments/:id/submissions` response `200` (teacher):
```json
{
  "success": true,
  "data": [ { "id": "...", "studentName": "...", "status": "evaluated", ... } ],
  "meta": { "total": 28, "limit": 20, "offset": 0, "hasMore": true }
}
```

---

## 8. Domain 5A — AI Evaluation Pipeline

### 8.1 AI Provider Abstraction Layer

```typescript
// src/services/ai/types.ts

import type { AssignmentRecord } from '../../modules/assignments/assignments.repository';

export interface TranscriptionResult {
  text: string;
  language?: string;
  confidence?: number;
}

export interface VisualAnalysisResult {
  relevanceScore: number;   // 0–100
  description: string;
}

export interface CriterionScore {
  criterionId: string;
  score: number;           // 0–100
  feedback: string;
}

export interface RubricEvaluationResult {
  criteriaScores: CriterionScore[];
  overallContentScore: number;   // 0–100
  overallFeedback: string;
}

export interface FactCheckResult {
  accuracyScore: number;   // 0–100
  flaggedClaims: Array<{ claim: string; verdict: string }>;
}

export interface RubricCriterionInput {
  id: string;
  name: string;
  description: string | null;
  weightPercentage: number;
  sortOrder: number;
}

// Every AI provider must implement this interface
export interface AIEvaluationProvider {
  readonly providerName: string;
  transcribe(videoPath: string): Promise<TranscriptionResult>;
  analyzeFrames(videoPath: string, assignmentDescription: string): Promise<VisualAnalysisResult>;
  evaluateRubric(
    transcript: string,
    assignment: AssignmentRecord,
    criteria: RubricCriterionInput[],
  ): Promise<RubricEvaluationResult>;
  factCheck(transcript: string, assignmentDescription: string): Promise<FactCheckResult>;
}
```

```typescript
// src/services/ai/providerFactory.ts
import { config } from '../../config/app.config';
import { GeminiProvider } from './providers/geminiProvider';
import { LocalProvider } from './providers/localProvider';
import type { AIEvaluationProvider } from './types';

let _provider: AIEvaluationProvider | null = null;

export function getAIProvider(): AIEvaluationProvider {
  if (_provider) return _provider;

  switch (config.AI_PROVIDER) {
    case 'gemini':
      _provider = new GeminiProvider();
      break;
    case 'local':
      _provider = new LocalProvider();
      break;
    default:
      throw new Error(`Unknown AI_PROVIDER: ${config.AI_PROVIDER}`);
  }

  return _provider;
}
```

### 8.2 GeminiProvider Implementation

```typescript
// src/services/ai/providers/geminiProvider.ts
import { GoogleGenerativeAI } from '@google/generative-ai';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

import { config } from '../../../config/app.config';
import { logger } from '../../../config/logger';
import type {
  AIEvaluationProvider, TranscriptionResult, VisualAnalysisResult,
  RubricEvaluationResult, FactCheckResult, RubricCriterionInput,
} from '../types';
import type { AssignmentRecord } from '../../../modules/assignments/assignments.repository';

const genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);

export class GeminiProvider implements AIEvaluationProvider {
  readonly providerName = 'gemini-2.0-flash';

  // ── Step 1: Transcription ──────────────────────────────────────────────────
  async transcribe(videoPath: string): Promise<TranscriptionResult> {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const videoBuffer = fs.readFileSync(videoPath);
    const uploadResult = await genAI.fileManager.uploadFile(videoPath, {
      mimeType: 'video/mp4',
      displayName: path.basename(videoPath),
    });

    logger.info({ uri: uploadResult.file.uri }, 'Gemini file upload complete');

    const result = await model.generateContent([
      { fileData: { fileUri: uploadResult.file.uri, mimeType: 'video/mp4' } },
      {
        text: 'Transcribe all spoken words in this video. Return only the transcript text. No timestamps, no speaker labels, no formatting.',
      },
    ]);

    return { text: result.response.text() };
  }

  // ── Step 2: Visual Frame Analysis ─────────────────────────────────────────
  async analyzeFrames(videoPath: string, assignmentDescription: string): Promise<VisualAnalysisResult> {
    const framesDir = `/tmp/frames_${Date.now()}`;
    fs.mkdirSync(framesDir, { recursive: true });

    try {
      // Extract 1 frame per 10 seconds, max 20 frames
      execSync(
        `ffmpeg -i "${videoPath}" -vf fps=0.1 "${framesDir}/frame_%04d.jpg" -hide_banner -loglevel error`,
      );

      const frameFiles = fs.readdirSync(framesDir).sort().slice(0, 20);
      if (frameFiles.length === 0) {
        return { relevanceScore: 50, description: 'No frames could be extracted' };
      }

      const frameParts = frameFiles.map((f) => ({
        inlineData: {
          data: fs.readFileSync(path.join(framesDir, f)).toString('base64'),
          mimeType: 'image/jpeg' as const,
        },
      }));

      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
      const result = await model.generateContent([
        ...frameParts,
        {
          text: `Assignment topic: "${assignmentDescription}". Analyse these video frames.
Return ONLY a JSON object: { "relevanceScore": <0-100>, "description": "<one sentence>" }`,
        },
      ]);

      const raw = result.response.text().replace(/```json|```/g, '').trim();
      return JSON.parse(raw) as VisualAnalysisResult;
    } finally {
      fs.rmSync(framesDir, { recursive: true, force: true });
    }
  }

  // ── Step 3: Rubric Evaluation ──────────────────────────────────────────────
  async evaluateRubric(
    transcript: string,
    assignment: AssignmentRecord,
    criteria: RubricCriterionInput[],
  ): Promise<RubricEvaluationResult> {
    const rubricJson = JSON.stringify(
      criteria
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => ({
          criterion_id: c.id,
          name: c.name,
          weight: c.weightPercentage,
          instructions: c.description ?? `Evaluate the student's coverage of: ${c.name}`,
        })),
    );

    const prompt = `You are an expert educational evaluator. Evaluate the student transcript against the rubric. Return ONLY valid JSON — no markdown, no explanation.

ASSIGNMENT DESCRIPTION:
${assignment.description}

RUBRIC CRITERIA:
${rubricJson}

STUDENT TRANSCRIPT:
${transcript}

Return this exact structure:
{
  "criteriaScores": [
    { "criterionId": "<uuid>", "score": <0-100>, "feedback": "<one sentence>" }
  ],
  "overallContentScore": <0-100>,
  "overallFeedback": "<2-3 sentences>"
}`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    const result = await model.generateContent(prompt);
    const raw = result.response.text().replace(/```json|```/g, '').trim();
    return JSON.parse(raw) as RubricEvaluationResult;
  }

  // ── Step 4: Fact-Checking ──────────────────────────────────────────────────
  async factCheck(transcript: string, assignmentDescription: string): Promise<FactCheckResult> {
    const prompt = `You are a fact-checker. Review this student transcript for factual accuracy related to the topic.

TOPIC: ${assignmentDescription}

TRANSCRIPT:
${transcript}

Return ONLY valid JSON:
{
  "accuracyScore": <0-100>,
  "flaggedClaims": [
    { "claim": "<exact quote>", "verdict": "<brief correction or 'accurate'>" }
  ]
}`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    const result = await model.generateContent(prompt);
    const raw = result.response.text().replace(/```json|```/g, '').trim();
    return JSON.parse(raw) as FactCheckResult;
  }
}
```

### 8.3 LocalProvider Shell

```typescript
// src/services/ai/providers/localProvider.ts
// Shell for Phase 3 — fill in when local model servers are running (see AI_Implementation_Plan.md)
import type { AIEvaluationProvider, TranscriptionResult, VisualAnalysisResult,
  RubricEvaluationResult, FactCheckResult, RubricCriterionInput } from '../types';
import type { AssignmentRecord } from '../../../modules/assignments/assignments.repository';

export class LocalProvider implements AIEvaluationProvider {
  readonly providerName = 'local-placeholder';

  async transcribe(_videoPath: string): Promise<TranscriptionResult> {
    throw new Error('LocalProvider.transcribe not yet implemented — set AI_PROVIDER=gemini');
  }

  async analyzeFrames(_videoPath: string, _desc: string): Promise<VisualAnalysisResult> {
    throw new Error('LocalProvider.analyzeFrames not yet implemented');
  }

  async evaluateRubric(_t: string, _a: AssignmentRecord, _c: RubricCriterionInput[]): Promise<RubricEvaluationResult> {
    throw new Error('LocalProvider.evaluateRubric not yet implemented');
  }

  async factCheck(_t: string, _d: string): Promise<FactCheckResult> {
    throw new Error('LocalProvider.factCheck not yet implemented');
  }
}
```

### 8.4 BullMQ Queues Setup

```typescript
// src/queues/evaluation.queue.ts
import { Queue } from 'bullmq';
import { redisClient } from '../config/redis.config';

export const evaluationQueue = new Queue('video-evaluation', {
  connection: redisClient,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 60_000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
});

// src/queues/notification.queue.ts
import { Queue } from 'bullmq';
import { redisClient } from '../config/redis.config';

export const notificationQueue = new Queue('notifications', {
  connection: redisClient,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'fixed', delay: 5_000 },
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 200 },
  },
});
```

> **Note on Redis config:** BullMQ requires a raw `ioredis`-compatible Redis connection, NOT the `redis` package client. Add a separate `ioredis` client instance to `redis.config.ts` named `redisClient` (separate from the existing `redisStore` used for rate-limiting). Install: `npm install ioredis`.

### 8.5 Evaluation Worker

```typescript
// src/workers/evaluationWorker.ts
import { Worker, Job } from 'bullmq';
import * as fs from 'fs';
import * as path from 'path';

import { redisClient } from '../config/redis.config';
import { config } from '../config/app.config';
import { logger } from '../config/logger';
import { downloadFromS3, buildSubmissionS3Key } from '../config/s3.config';
import { getAIProvider } from '../services/ai/providerFactory';
import { findSubmissionById, updateSubmissionStatus, updateSubmissionRetryCount } from '../modules/submissions/submissions.repository';
import { findAssignmentById } from '../modules/assignments/assignments.repository';
import { listRubricCriteria } from '../modules/assignments/rubric.repository';
import { insertEvaluationResult } from '../modules/evaluations/evaluations.repository';
import { notificationQueue } from '../queues/notification.queue';

interface EvaluationJobData {
  submissionId: string;
}

const worker = new Worker<EvaluationJobData>(
  'video-evaluation',
  async (job: Job<EvaluationJobData>) => {
    const { submissionId } = job.data;
    const ai = getAIProvider();
    let videoPath: string | null = null;

    try {
      // ── 1. Load submission + assignment data ──────────────────────────────
      const submission = await findSubmissionById(submissionId);
      if (!submission) throw new Error(`Submission ${submissionId} not found`);

      const assignment = await findAssignmentById(submission.assignmentId);
      if (!assignment) throw new Error(`Assignment ${submission.assignmentId} not found`);

      const criteria = await listRubricCriteria(submission.assignmentId);

      // ── 2. Download video from S3 to temp path ────────────────────────────
      await updateSubmissionStatus(submissionId, 'transcribing');
      videoPath = path.join('/tmp', `submission_${submissionId}_${Date.now()}.mp4`);
      await downloadFromS3(submission.s3Key, videoPath);

      // ── 3. Transcription ──────────────────────────────────────────────────
      logger.info({ submissionId }, 'Starting transcription');
      const { text: transcript } = await ai.transcribe(videoPath);

      // ── 4. Visual frame analysis ──────────────────────────────────────────
      await updateSubmissionStatus(submissionId, 'analyzing');
      logger.info({ submissionId }, 'Starting visual analysis');
      const visualResult = await ai.analyzeFrames(videoPath, assignment.description);

      // ── 5. Rubric evaluation ──────────────────────────────────────────────
      await updateSubmissionStatus(submissionId, 'scoring');
      logger.info({ submissionId }, 'Starting rubric evaluation');
      const rubricResult = await ai.evaluateRubric(transcript, assignment, criteria as any);

      // ── 6. Fact-checking ──────────────────────────────────────────────────
      const factResult = await ai.factCheck(transcript, assignment.description);

      // ── 7. Calculate composite score ──────────────────────────────────────
      const wContent  = Number(assignment.weightContentRelevance) / 100;
      const wAccuracy = Number(assignment.weightFactualAccuracy)  / 100;
      const wVisual   = Number(assignment.weightVisualRelevance)  / 100;

      const compositeScore =
        rubricResult.overallContentScore * wContent +
        factResult.accuracyScore          * wAccuracy +
        visualResult.relevanceScore       * wVisual;

      const finalMarks = (compositeScore / 100) * Number(assignment.totalMarks);

      // ── 8. Save evaluation results ────────────────────────────────────────
      await insertEvaluationResult({
        submissionId,
        transcript,
        contentRelevanceScore: rubricResult.overallContentScore,
        factualAccuracyScore:  factResult.accuracyScore,
        visualRelevanceScore:  visualResult.relevanceScore,
        compositeScore,
        finalMarks,
        rubricBreakdown: rubricResult.criteriaScores.map((cs) => {
          const criterion = criteria.find((c: any) => c.id === cs.criterionId);
          return {
            criterion_id: cs.criterionId,
            name: criterion?.name ?? 'Unknown',
            weight: criterion?.weightPercentage ?? 0,
            score: cs.score,
            feedback: cs.feedback,
          };
        }),
        aiFeedback: rubricResult.overallFeedback,
        modelUsed: ai.providerName,
      });

      // ── 9. Update submission status → evaluated ───────────────────────────
      await updateSubmissionStatus(submissionId, 'evaluated', { evaluatedAt: new Date() });

      // ── 10. Notify teacher ────────────────────────────────────────────────
      await notificationQueue.add('evaluation_complete', {
        type: 'evaluation_complete',
        submissionId,
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
      });

      logger.info({ submissionId, compositeScore }, 'Evaluation complete');

    } catch (err) {
      logger.error({ submissionId, err }, 'Evaluation worker error');
      await updateSubmissionRetryCount(submissionId);
      if (job.attemptsMade >= (job.opts.attempts ?? 3) - 1) {
        await updateSubmissionStatus(submissionId, 'failed', {
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      }
      throw err; // Let BullMQ handle retry
    } finally {
      if (videoPath && fs.existsSync(videoPath)) {
        fs.unlinkSync(videoPath);
      }
    }
  },
  {
    connection: redisClient,
    concurrency: config.EVAL_QUEUE_CONCURRENCY ?? 3,
    limiter: {
      max: config.EVAL_RATE_MAX ?? 10,
      duration: config.EVAL_RATE_WINDOW_MS ?? 60_000,
    },
  },
);

worker.on('completed', (job) => logger.info({ jobId: job.id }, 'Evaluation job completed'));
worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Evaluation job failed'));

export { worker as evaluationWorker };
```

> **Running the worker:** Start separately from the API process: `npm run worker:eval`. In production, use PM2 to manage both the API and worker processes.

### 8.6 `evaluations.repository.ts`

```typescript
// src/modules/evaluations/evaluations.repository.ts
import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;
const db = (c?: Queryable) => c ?? pool;

export interface EvaluationRecord {
  id: string;
  submissionId: string;
  transcript: string | null;
  contentRelevanceScore: string;
  factualAccuracyScore: string;
  visualRelevanceScore: string;
  compositeScore: string;
  finalMarks: string;
  rubricBreakdown: object[];
  aiFeedback: string | null;
  modelUsed: string | null;
  evaluatedAt: Date;
  createdAt: Date;
}

export async function insertEvaluationResult(params: {
  submissionId: string;
  transcript: string;
  contentRelevanceScore: number;
  factualAccuracyScore: number;
  visualRelevanceScore: number;
  compositeScore: number;
  finalMarks: number;
  rubricBreakdown: object[];
  aiFeedback: string;
  modelUsed: string;
}, client?: Queryable): Promise<EvaluationRecord> {
  const { rows } = await db(client).query(
    `INSERT INTO evaluation_results
       (submission_id, transcript, content_relevance_score, factual_accuracy_score,
        visual_relevance_score, composite_score, final_marks, rubric_breakdown,
        ai_feedback, model_used)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [
      params.submissionId, params.transcript, params.contentRelevanceScore,
      params.factualAccuracyScore, params.visualRelevanceScore, params.compositeScore,
      params.finalMarks, JSON.stringify(params.rubricBreakdown),
      params.aiFeedback, params.modelUsed,
    ],
  );
  return rows[0];
}

export async function findEvaluationBySubmission(
  submissionId: string,
  client?: Queryable,
): Promise<EvaluationRecord | null> {
  const { rows } = await db(client).query(
    `SELECT
       id, submission_id AS "submissionId", transcript,
       content_relevance_score AS "contentRelevanceScore",
       factual_accuracy_score  AS "factualAccuracyScore",
       visual_relevance_score  AS "visualRelevanceScore",
       composite_score         AS "compositeScore",
       final_marks             AS "finalMarks",
       rubric_breakdown        AS "rubricBreakdown",
       ai_feedback             AS "aiFeedback",
       model_used              AS "modelUsed",
       evaluated_at            AS "evaluatedAt",
       created_at              AS "createdAt"
     FROM evaluation_results
     WHERE submission_id = $1`,
    [submissionId],
  );
  return rows[0] ?? null;
}
```

### 8.7 `evaluations.service.ts` + Controller + Router

```typescript
// src/modules/evaluations/evaluations.service.ts
import { ForbiddenError, NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findSubmissionById } from '../submissions/submissions.repository';
import { findEvaluationBySubmission } from './evaluations.repository';

export async function getEvaluationForSubmission(
  actor: AuthenticatedUser,
  submissionId: string,
) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) throw new NotFoundError('Submission not found');

  // Students can only see their own evaluations
  if (actor.role === 'student' && submission.studentId !== actor.id) {
    throw new ForbiddenError('Access denied');
  }

  const evaluation = await findEvaluationBySubmission(submissionId);
  if (!evaluation) throw new NotFoundError('Evaluation not yet available');

  return { submission, evaluation };
}
```

```typescript
// src/modules/evaluations/evaluations.controller.ts
import type { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import * as evaluationsService from './evaluations.service';

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const result = await evaluationsService.getEvaluationForSubmission(
    req.user!,
    req.params.submissionId,
  );
  return sendSuccess(res, result);
});
```

```typescript
// src/modules/evaluations/evaluations.router.ts
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import { z } from 'zod';
import * as ctrl from './evaluations.controller';

export const evaluationsRouter = Router();

evaluationsRouter.get(
  '/submissions/:submissionId/evaluation',
  authenticate,
  validate({ params: z.object({ submissionId: z.string().uuid() }) }),
  ctrl.detail,
);
```

### 8.8 API Endpoints — Evaluations

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/submissions/:id/evaluation` | all (student: own submission only) | Get AI evaluation result for a submission |

Response `200`:
```json
{
  "success": true,
  "data": {
    "submission": { "id": "...", "status": "evaluated", "studentName": "..." },
    "evaluation": {
      "transcript": "Good morning everyone, today I will...",
      "contentRelevanceScore": "82.00",
      "factualAccuracyScore": "75.00",
      "visualRelevanceScore": "68.00",
      "compositeScore": "76.50",
      "finalMarks": "76.50",
      "rubricBreakdown": [
        { "criterion_id": "...", "name": "Introduction", "weight": 30, "score": 88, "feedback": "Clear opening with stated objectives." }
      ],
      "aiFeedback": "The student demonstrated a solid understanding...",
      "modelUsed": "gemini-2.0-flash",
      "evaluatedAt": "2026-05-07T10:30:00Z"
    }
  }
}
```

---

## 9. Domain 5B — Teacher Grading

### 9.1 Grading Workflow

```
Teacher opens submission detail page
  ↓
Sees: video player + transcript + per-criterion AI scores + rubric breakdown
  ↓
Two options:
  (a) Approve AI score  → POST /submissions/:id/grade  { isAiApproved: true }
  (b) Override scores   → POST /submissions/:id/grade  { isAiApproved: false, finalMarks, criteriaOverrides, overrideReason }
  ↓
Grade saved to teacher_grades
  ↓
Submission status → 'graded'
  ↓
Notification queued → student: "Your grade has been published"
```

**Override threshold rule:** If `Math.abs(finalMarks - evaluation.finalMarks) / assignment.totalMarks > 0.20`, then `overrideReason` is required. Enforced in the service layer.

### 9.2 `grades.schema.ts`

```typescript
// src/modules/grades/grades.schema.ts
import { z } from 'zod';

export const submissionGradeParamsSchema = z.object({
  submissionId: z.string().uuid(),
});

export const createGradeSchema = z.object({
  isAiApproved: z.boolean(),
  finalMarks: z.number().min(0).max(100_000),  // max matches DB DECIMAL(6,2)
  teacherNotes: z.string().max(2000).optional(),
  overrideReason: z.string().max(1000).optional(),
});

export const classroomGradesQuerySchema = z.object({
  limit:  z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
```

### 9.3 `grades.repository.ts`

```typescript
// src/modules/grades/grades.repository.ts
import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';

type Queryable = PoolClient | typeof pool;
const db = (c?: Queryable) => c ?? pool;

export interface GradeRecord {
  id: string;
  submissionId: string;
  teacherId: string;
  finalMarks: string;
  teacherNotes: string | null;
  overrideReason: string | null;
  isAiApproved: boolean;
  exportForTraining: boolean;
  gradedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  // Joined fields
  teacherName?: string;
}

export async function insertGrade(params: {
  submissionId: string;
  teacherId: string;
  finalMarks: number;
  teacherNotes?: string;
  overrideReason?: string;
  isAiApproved: boolean;
}, client?: Queryable): Promise<GradeRecord> {
  const { rows } = await db(client).query(
    `INSERT INTO teacher_grades
       (submission_id, teacher_id, final_marks, teacher_notes, override_reason, is_ai_approved)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      params.submissionId, params.teacherId, params.finalMarks,
      params.teacherNotes ?? null, params.overrideReason ?? null, params.isAiApproved,
    ],
  );
  return rows[0];
}

export async function findGradeBySubmission(
  submissionId: string,
  client?: Queryable,
): Promise<GradeRecord | null> {
  const { rows } = await db(client).query(
    `SELECT tg.*, u.full_name AS "teacherName"
     FROM teacher_grades tg
     JOIN users u ON u.id = tg.teacher_id
     WHERE tg.submission_id = $1`,
    [submissionId],
  );
  return rows[0] ?? null;
}

export async function findGradesByClassroom(
  classroomId: string,
  params: { limit: number; offset: number },
): Promise<{ rows: object[]; total: number }> {
  const [dataResult, countResult] = await Promise.all([
    pool.query(
      `SELECT
         s.id AS "submissionId",
         u.id AS "studentId", u.full_name AS "studentName", u.email AS "studentEmail",
         a.id AS "assignmentId", a.title AS "assignmentTitle", a.total_marks AS "totalMarks",
         tg.final_marks AS "finalMarks",
         tg.is_ai_approved AS "isAiApproved",
         tg.graded_at AS "gradedAt",
         er.composite_score AS "aiScore"
       FROM submissions s
       JOIN users u ON u.id = s.student_id
       JOIN assignments a ON a.id = s.assignment_id
       LEFT JOIN teacher_grades tg ON tg.submission_id = s.id
       LEFT JOIN evaluation_results er ON er.submission_id = s.id
       WHERE a.classroom_id = $1
         AND s.status NOT IN ('failed', 'pending')
       ORDER BY a.title, u.full_name
       LIMIT $2 OFFSET $3`,
      [classroomId, params.limit, params.offset],
    ),
    pool.query(
      `SELECT COUNT(DISTINCT s.id)
       FROM submissions s
       JOIN assignments a ON a.id = s.assignment_id
       WHERE a.classroom_id = $1 AND s.status NOT IN ('failed','pending')`,
      [classroomId],
    ),
  ]);

  return { rows: dataResult.rows, total: parseInt(countResult.rows[0].count, 10) };
}
```

### 9.4 `grades.service.ts`

```typescript
// src/modules/grades/grades.service.ts
import { withTransaction } from '../../db/transaction';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors';
import type { AuthenticatedUser } from '../../shared/types/common.types';
import { findAssignmentById } from '../assignments/assignments.repository';
import { findSubmissionById, updateSubmissionStatus } from '../submissions/submissions.repository';
import { findEvaluationBySubmission } from '../evaluations/evaluations.repository';
import { notificationQueue } from '../../queues/notification.queue';
import { findGradeBySubmission, findGradesByClassroom, insertGrade } from './grades.repository';

export async function gradeSubmission(
  actor: AuthenticatedUser,
  submissionId: string,
  payload: {
    isAiApproved: boolean;
    finalMarks: number;
    teacherNotes?: string;
    overrideReason?: string;
  },
) {
  if (actor.role === 'student') throw new ForbiddenError('Students cannot grade submissions');

  const submission = await findSubmissionById(submissionId);
  if (!submission) throw new NotFoundError('Submission not found');
  if (submission.status !== 'evaluated') {
    throw new BadRequestError('Submission has not been evaluated yet');
  }

  const existing = await findGradeBySubmission(submissionId);
  if (existing) throw new ConflictError('This submission has already been graded');

  const assignment = await findAssignmentById(submission.assignmentId);
  if (!assignment) throw new NotFoundError('Assignment not found');

  const evaluation = await findEvaluationBySubmission(submissionId);
  if (!evaluation) throw new NotFoundError('Evaluation not found');

  // Override threshold check: require reason if deviation > 20% of total marks
  if (!payload.isAiApproved) {
    const aiMarks = Number(evaluation.finalMarks);
    const deviation = Math.abs(payload.finalMarks - aiMarks) / Number(assignment.totalMarks);
    if (deviation > 0.20 && !payload.overrideReason?.trim()) {
      throw new BadRequestError(
        'An override reason is required when the grade deviates more than 20% from the AI score',
      );
    }
  }

  const grade = await withTransaction(async (client) => {
    const g = await insertGrade(
      {
        submissionId,
        teacherId: actor.id,
        finalMarks: payload.finalMarks,
        teacherNotes: payload.teacherNotes,
        overrideReason: payload.overrideReason,
        isAiApproved: payload.isAiApproved,
      },
      client,
    );

    await updateSubmissionStatus(submissionId, 'graded', { gradedAt: new Date() }, client);
    return g;
  });

  // Notify student
  await notificationQueue.add('grade_published', {
    type: 'grade_published',
    submissionId,
    studentId: submission.studentId,
    assignmentId: submission.assignmentId,
  });

  return grade;
}

export async function getGradeForSubmission(
  actor: AuthenticatedUser,
  submissionId: string,
) {
  const submission = await findSubmissionById(submissionId);
  if (!submission) throw new NotFoundError('Submission not found');

  if (actor.role === 'student' && submission.studentId !== actor.id) {
    throw new ForbiddenError('Access denied');
  }

  const grade = await findGradeBySubmission(submissionId);
  return grade ?? null;
}

export async function getClassroomGrades(
  actor: AuthenticatedUser,
  classroomId: string,
  params: { limit: number; offset: number },
) {
  if (actor.role === 'student') throw new ForbiddenError('Access denied');
  return findGradesByClassroom(classroomId, params);
}
```

### 9.5 `grades.controller.ts` + Router

```typescript
// src/modules/grades/grades.controller.ts
import type { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import { paginationParams } from '../../shared/utils/pagination.util';
import * as gradesService from './grades.service';

export const createGrade = asyncHandler(async (req: Request, res: Response) => {
  const grade = await gradesService.gradeSubmission(req.user!, req.params.submissionId, req.body);
  return sendSuccess(res, grade, 201);
});

export const getGrade = asyncHandler(async (req: Request, res: Response) => {
  const grade = await gradesService.getGradeForSubmission(req.user!, req.params.submissionId);
  return sendSuccess(res, grade);
});

export const classroomGrades = asyncHandler(async (req: Request, res: Response) => {
  const { limit, offset } = paginationParams(req.query as Record<string, string>);
  const result = await gradesService.getClassroomGrades(req.user!, req.params.classroomId, { limit, offset });
  return sendSuccess(res, result.rows, 200, {
    total: result.total, limit, offset,
    hasMore: offset + result.rows.length < result.total,
  });
});
```

```typescript
// src/modules/grades/grades.router.ts
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import { z } from 'zod';
import * as ctrl from './grades.controller';
import { createGradeSchema, submissionGradeParamsSchema, classroomGradesQuerySchema } from './grades.schema';

export const gradesRouter = Router();

gradesRouter.post(
  '/submissions/:submissionId/grade',
  authenticate,
  validate({ params: submissionGradeParamsSchema, body: createGradeSchema }),
  ctrl.createGrade,
);

gradesRouter.get(
  '/submissions/:submissionId/grade',
  authenticate,
  validate({ params: submissionGradeParamsSchema }),
  ctrl.getGrade,
);

gradesRouter.get(
  '/classrooms/:classroomId/grades',
  authenticate,
  validate({
    params: z.object({ classroomId: z.string().uuid() }),
    query: classroomGradesQuerySchema,
  }),
  ctrl.classroomGrades,
);
```

### 9.6 API Endpoints — Grades

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/submissions/:id/grade` | `staff, admin, super_admin` | Grade a submission (approve AI score or override) |
| `GET` | `/submissions/:id/grade` | all (student: own only) | Get published grade for a submission |
| `GET` | `/classrooms/:id/grades` | `staff, admin, super_admin` | Aggregated grade view across all assignments in classroom |

`POST /submissions/:id/grade` body:
```json
{
  "isAiApproved": false,
  "finalMarks": 68.0,
  "teacherNotes": "Good effort but missed key clinical concepts.",
  "overrideReason": "Student clearly misunderstood the pathophysiology section."
}
```

---

## 10. Domain 5C — Notifications

### 10.1 Notification Taxonomy

| Type | Triggered by | Recipient | Title | Body |
|---|---|---|---|---|
| `submission_received` | `confirmUpload` service | Student | "Submission received" | "Your video for [Assignment] has been received and is queued for evaluation." |
| `evaluation_complete` | Evaluation worker | All teachers in classroom | "AI evaluation ready" | "AI has evaluated [Student Name]'s submission for [Assignment]. Review it now." |
| `grade_published` | `gradeSubmission` service | Student | "Your grade is available" | "Your final mark for [Assignment] has been published." |

### 10.2 `notifications.repository.ts`

```typescript
// src/modules/notifications/notifications.repository.ts
import { pool } from '../../db/pool';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export async function insertNotification(params: {
  userId: string;
  type: string;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}): Promise<NotificationRecord> {
  const { rows } = await pool.query(
    `INSERT INTO notifications (user_id, type, title, body, metadata)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id AS "userId", type, title, body, metadata,
               is_read AS "isRead", read_at AS "readAt", created_at AS "createdAt"`,
    [params.userId, params.type, params.title, params.body, JSON.stringify(params.metadata ?? {})],
  );
  return rows[0];
}

export async function listNotificationsForUser(
  userId: string,
  params: { limit: number; offset: number },
): Promise<{ rows: NotificationRecord[]; total: number; unreadCount: number }> {
  const [dataResult, countResult, unreadResult] = await Promise.all([
    pool.query(
      `SELECT id, user_id AS "userId", type, title, body, metadata,
              is_read AS "isRead", read_at AS "readAt", created_at AS "createdAt"
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, params.limit, params.offset],
    ),
    pool.query(`SELECT COUNT(*) FROM notifications WHERE user_id = $1`, [userId]),
    pool.query(`SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE`, [userId]),
  ]);

  return {
    rows: dataResult.rows,
    total: parseInt(countResult.rows[0].count, 10),
    unreadCount: parseInt(unreadResult.rows[0].count, 10),
  };
}

export async function markNotificationRead(
  id: string,
  userId: string,
): Promise<NotificationRecord | null> {
  const { rows } = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id AS "userId", type, title, body, metadata,
               is_read AS "isRead", read_at AS "readAt", created_at AS "createdAt"`,
    [id, userId],
  );
  return rows[0] ?? null;
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const { rowCount } = await pool.query(
    `UPDATE notifications SET is_read = TRUE, read_at = NOW()
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId],
  );
  return rowCount ?? 0;
}
```

### 10.3 Notification Worker

```typescript
// src/workers/notificationWorker.ts
import { Worker, Job } from 'bullmq';
import { redisClient } from '../config/redis.config';
import { logger } from '../config/logger';
import { sendEmail } from '../shared/email/email.service';
import { insertNotification } from '../modules/notifications/notifications.repository';
import { findSubmissionById } from '../modules/submissions/submissions.repository';
import { findAssignmentById } from '../modules/assignments/assignments.repository';
import { pool } from '../db/pool';
import {
  buildSubmissionReceivedEmail,
  buildEvaluationCompleteEmail,
  buildGradePublishedEmail,
} from '../shared/email/email.templates';

interface NotificationJobData {
  type: 'submission_received' | 'evaluation_complete' | 'grade_published';
  submissionId: string;
  assignmentId: string;
  studentId: string;
}

const worker = new Worker<NotificationJobData>(
  'notifications',
  async (job: Job<NotificationJobData>) => {
    const { type, submissionId, assignmentId, studentId } = job.data;

    const submission = await findSubmissionById(submissionId);
    if (!submission) return;

    const assignment = await findAssignmentById(assignmentId);
    if (!assignment) return;

    // Get student info
    const { rows: studentRows } = await pool.query(
      `SELECT full_name, email FROM users WHERE id = $1`,
      [studentId],
    );
    const student = studentRows[0];
    if (!student) return;

    if (type === 'submission_received') {
      await insertNotification({
        userId: studentId,
        type,
        title: 'Submission received',
        body: `Your video for "${assignment.title}" has been received and is queued for evaluation.`,
        metadata: { submissionId, assignmentId },
      });
      await sendEmail(buildSubmissionReceivedEmail(student.email, student.full_name, assignment.title));
    }

    if (type === 'evaluation_complete') {
      // Notify all teachers in the classroom (coordinator + teachers)
      const { rows: teachers } = await pool.query(
        `SELECT u.id, u.full_name, u.email
         FROM classroom_members cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.classroom_id = (SELECT classroom_id FROM assignments WHERE id = $1)
           AND cm.role = 'teacher'
           AND cm.removed_at IS NULL
         UNION
         SELECT u.id, u.full_name, u.email
         FROM classrooms c
         JOIN users u ON u.id = c.coordinator_id
         WHERE c.id = (SELECT classroom_id FROM assignments WHERE id = $1)`,
        [assignmentId],
      );

      for (const teacher of teachers) {
        await insertNotification({
          userId: teacher.id,
          type,
          title: 'AI evaluation ready',
          body: `AI has evaluated ${student.full_name}'s submission for "${assignment.title}". Review it now.`,
          metadata: { submissionId, assignmentId, studentId },
        });
        await sendEmail(buildEvaluationCompleteEmail(
          teacher.email, teacher.full_name, student.full_name, assignment.title,
        ));
      }
    }

    if (type === 'grade_published') {
      await insertNotification({
        userId: studentId,
        type,
        title: 'Your grade is available',
        body: `Your final mark for "${assignment.title}" has been published.`,
        metadata: { submissionId, assignmentId },
      });
      await sendEmail(buildGradePublishedEmail(student.email, student.full_name, assignment.title));
    }
  },
  { connection: redisClient, concurrency: 5 },
);

worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Notification job failed'));
export { worker as notificationWorker };
```

### 10.4 `notifications.controller.ts` + Router

```typescript
// src/modules/notifications/notifications.controller.ts
import type { Request, Response } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler.util';
import { sendSuccess } from '../../shared/utils/response.util';
import { paginationParams } from '../../shared/utils/pagination.util';
import { NotFoundError } from '../../shared/errors';
import {
  listNotificationsForUser,
  markNotificationRead,
  markAllNotificationsRead,
} from './notifications.repository';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { limit, offset } = paginationParams(req.query as Record<string, string>);
  const result = await listNotificationsForUser(req.user!.id, { limit, offset });
  return sendSuccess(res, result.rows, 200, {
    total: result.total,
    unreadCount: result.unreadCount,
    limit, offset,
    hasMore: offset + result.rows.length < result.total,
  });
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const notification = await markNotificationRead(req.params.id, req.user!.id);
  if (!notification) throw new NotFoundError('Notification not found');
  return sendSuccess(res, notification);
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const count = await markAllNotificationsRead(req.user!.id);
  return sendSuccess(res, { markedRead: count });
});
```

```typescript
// src/modules/notifications/notifications.router.ts
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.middleware';
import { validate } from '../../middleware/validate.middleware';
import { z } from 'zod';
import * as ctrl from './notifications.controller';

export const notificationsRouter = Router();

notificationsRouter.get('/notifications', authenticate, ctrl.list);

notificationsRouter.patch(
  '/notifications/:id/read',
  authenticate,
  validate({ params: z.object({ id: z.string().uuid() }) }),
  ctrl.markRead,
);

notificationsRouter.patch(
  '/notifications/read-all',
  authenticate,
  ctrl.markAllRead,
);
```

### 10.5 New Email Templates

Add the following to `src/shared/email/email.templates.ts`:

```typescript
// Add to existing email.templates.ts

export function buildSubmissionReceivedEmail(
  to: string, fullName: string, assignmentTitle: string,
) {
  return {
    to,
    subject: `Submission received — ${assignmentTitle}`,
    text: `Hi ${fullName},\n\nYour video submission for "${assignmentTitle}" has been received and is queued for AI evaluation. You will be notified once the evaluation is complete.\n\nVideoEval`,
    html: `<p>Hi ${fullName},</p><p>Your video submission for <strong>${assignmentTitle}</strong> has been received and is queued for AI evaluation.</p><p>You will be notified once the evaluation is complete.</p><p>VideoEval Team</p>`,
  };
}

export function buildEvaluationCompleteEmail(
  to: string, teacherName: string, studentName: string, assignmentTitle: string,
) {
  return {
    to,
    subject: `AI evaluation ready — ${studentName} · ${assignmentTitle}`,
    text: `Hi ${teacherName},\n\nThe AI evaluation for ${studentName}'s submission on "${assignmentTitle}" is ready. Please log in to review and grade.\n\nVideoEval`,
    html: `<p>Hi ${teacherName},</p><p>The AI evaluation for <strong>${studentName}</strong>'s submission on <strong>${assignmentTitle}</strong> is ready.</p><p>Please log in to review and grade the submission.</p><p>VideoEval Team</p>`,
  };
}

export function buildGradePublishedEmail(
  to: string, fullName: string, assignmentTitle: string,
) {
  return {
    to,
    subject: `Your grade is available — ${assignmentTitle}`,
    text: `Hi ${fullName},\n\nYour final grade for "${assignmentTitle}" has been published. Log in to view your marks and feedback.\n\nVideoEval`,
    html: `<p>Hi ${fullName},</p><p>Your final grade for <strong>${assignmentTitle}</strong> has been published.</p><p>Log in to view your marks and feedback.</p><p>VideoEval Team</p>`,
  };
}
```

### 10.6 API Endpoints — Notifications

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/notifications` | all | List notifications for the current user (paginated) |
| `PATCH` | `/notifications/:id/read` | all | Mark a single notification as read |
| `PATCH` | `/notifications/read-all` | all | Mark all notifications as read |

---

## 11. Updated `app.ts`

Register the four new routers in `src/app.ts`:

```typescript
// Add imports at top of app.ts
import { submissionsRouter } from './modules/submissions/submissions.router';
import { evaluationsRouter } from './modules/evaluations/evaluations.router';
import { gradesRouter } from './modules/grades/grades.router';
import { notificationsRouter } from './modules/notifications/notifications.router';

// Add inside createApp(), after existing router registrations:
app.use(config.API_PREFIX, submissionsRouter);
app.use(config.API_PREFIX, evaluationsRouter);
app.use(config.API_PREFIX, gradesRouter);
app.use(config.API_PREFIX, notificationsRouter);
```

Also add `downloadFromS3` and `buildSubmissionS3Key` helpers to `src/config/s3.config.ts`:

```typescript
// Add to s3.config.ts

import * as fs from 'fs';
import { GetObjectCommand } from '@aws-sdk/client-s3';

export function buildSubmissionS3Key(params: {
  institutionId: string;
  assignmentId: string;
  studentId: string;
  fileName: string;
}): string {
  const ext = params.fileName.split('.').pop() ?? 'mp4';
  return `institutions/${params.institutionId}/assignments/${params.assignmentId}/students/${params.studentId}/${Date.now()}.${ext}`;
}

export async function downloadFromS3(s3Key: string, destPath: string): Promise<void> {
  const command = new GetObjectCommand({ Bucket: config.S3_BUCKET_NAME, Key: s3Key });
  const response = await s3Client.send(command);
  const stream = response.Body as NodeJS.ReadableStream;

  await new Promise<void>((resolve, reject) => {
    const writeStream = fs.createWriteStream(destPath);
    stream.pipe(writeStream);
    stream.on('error', reject);
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });
}
```

---

## 12. Testing Strategy

Follow the exact same pattern as Domains 1–3 (`jest` + `supertest`). Add:

```
tests/
├── unit/
│   ├── grades.service.test.ts          # Override threshold logic, permission checks
│   ├── submission.service.test.ts      # Re-submission logic, deadline enforcement
│   └── ai/
│       └── geminiProvider.test.ts      # Mock @google/generative-ai; test JSON parsing
│
├── integration/
│   ├── submissions.test.ts             # Full upload-url → confirm flow
│   ├── evaluations.test.ts             # Mock worker; seed evaluation_results; test GET
│   ├── grades.test.ts                  # Approve AI score; override with/without reason
│   └── notifications.test.ts          # Mark read; mark all read; pagination
│
└── fixtures/
    ├── submission.fixture.ts
    ├── evaluation.fixture.ts
    └── grade.fixture.ts
```

**Key unit test cases:**

| Area | Test |
|---|---|
| Submission service | Blocks submission when deadline passed |
| Submission service | Blocks re-submission when `allowResubmission = false` |
| Submission service | Archives old submission before creating new (re-submission) |
| Grade service | Requires `overrideReason` when deviation > 20% |
| Grade service | Blocks grading before evaluation is complete |
| Grade service | Students cannot grade |
| Notification worker | Sends to all teachers in classroom (coordinator + member teachers) |
| AI provider | `GeminiProvider.evaluateRubric` correctly builds and parses Gemini prompt/response |

---

## 13. Appendix — Full API Endpoint Map (Domains 4–5)

### Domain 4 — Video Submissions

| Method | Path | Auth | Status |
|---|---|---|---|
| `POST` | `/assignments/:id/submissions/upload-url` | `student` | 🔲 To implement |
| `POST` | `/assignments/:id/submissions/:sid/confirm` | `student` | 🔲 To implement |
| `GET` | `/assignments/:id/submissions/mine` | `student` | 🔲 To implement |
| `GET` | `/assignments/:id/submissions` | `staff, admin, super_admin` | 🔲 To implement |
| `GET` | `/submissions/:id` | all | 🔲 To implement |

### Domain 5A — Evaluations

| Method | Path | Auth | Status |
|---|---|---|---|
| `GET` | `/submissions/:id/evaluation` | all (student: own) | 🔲 To implement |

### Domain 5B — Grading

| Method | Path | Auth | Status |
|---|---|---|---|
| `POST` | `/submissions/:id/grade` | `staff, admin, super_admin` | 🔲 To implement |
| `GET` | `/submissions/:id/grade` | all (student: own) | 🔲 To implement |
| `GET` | `/classrooms/:id/grades` | `staff, admin, super_admin` | 🔲 To implement |

### Domain 5C — Notifications

| Method | Path | Auth | Status |
|---|---|---|---|
| `GET` | `/notifications` | all | 🔲 To implement |
| `PATCH` | `/notifications/:id/read` | all | 🔲 To implement |
| `PATCH` | `/notifications/read-all` | all | 🔲 To implement |

---

*End of VideoEval Backend Developer Guide — Domains 4 & 5*  
*For the AI provider migration plan (Gemini → local model → fine-tuned model), refer to `VideoEval_AI_Implementation_Plan.md`.*
