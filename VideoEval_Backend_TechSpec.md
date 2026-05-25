# VideoEval — Backend Technical Specification
### AI-Powered Student Video Evaluation Platform · Domains 1–3

> **Version:** 1.1  
> **Stack:** Node.js · Express.js · PostgreSQL 16 · Redis 7 · Flyway  
> **Scope:** Domain 1 (Auth & Identity) · Domain 2 (Classrooms & Enrollment) · Domain 3 (Assignments)  
> **Last Updated:** April 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Tech Stack & Rationale](#3-tech-stack--rationale)
4. [Project Structure](#4-project-structure)
5. [Environment Configuration](#5-environment-configuration)
6. [Database Design — Domains 1–3](#6-database-design--domains-13)
   - 6.1 [Domain 1 — Auth & Identity](#61-domain-1--auth--identity)
   - 6.2 [Domain 2 — Classrooms & Enrollment](#62-domain-2--classrooms--enrollment)
   - 6.3 [Domain 3 — Assignments](#63-domain-3--assignments)
   - 6.4 [Entity Relationship Overview](#64-entity-relationship-overview)
7. [Flyway Migration Strategy](#7-flyway-migration-strategy)
8. [Domain 1 — Auth & Identity Implementation](#8-domain-1--auth--identity-implementation)
   - 8.1 [JWT Strategy](#81-jwt-strategy)
   - 8.2 [Redis Session Layer](#82-redis-session-layer)
   - 8.3 [Login Lockout (Redis)](#83-login-lockout-redis)
   - 8.4 [Password & Hashing](#84-password--hashing)
   - 8.5 [API Endpoints — Auth](#85-api-endpoints--auth)
   - 8.6 [API Endpoints — Institutions](#86-api-endpoints--institutions)
   - 8.7 [API Endpoints — Users](#87-api-endpoints--users)
9. [Domain 2 — Classrooms & Enrollment Implementation](#9-domain-2--classrooms--enrollment-implementation)
   - 9.1 [Permission Model](#91-permission-model)
   - 9.2 [Invitation Flow](#92-invitation-flow)
   - 9.3 [API Endpoints — Classrooms](#93-api-endpoints--classrooms)
   - 9.4 [API Endpoints — Classroom Members](#94-api-endpoints--classroom-members)
   - 9.5 [API Endpoints — Invitations](#95-api-endpoints--invitations)
10. [Domain 3 — Assignments Implementation](#10-domain-3--assignments-implementation)
    - 10.1 [Assignment Lifecycle](#101-assignment-lifecycle)
    - 10.2 [Rubric Design & AI Context](#102-rubric-design--ai-context)
    - 10.3 [API Endpoints — Assignments](#103-api-endpoints--assignments)
    - 10.4 [API Endpoints — Rubric Criteria](#104-api-endpoints--rubric-criteria)
    - 10.5 [API Endpoints — Attachments](#105-api-endpoints--attachments)
11. [Middleware Architecture](#11-middleware-architecture)
12. [Security Implementation](#12-security-implementation)
13. [Input Validation](#13-input-validation)
14. [Error Handling](#14-error-handling)
15. [Logging](#15-logging)
16. [Database Query Patterns & Optimization](#16-database-query-patterns--optimization)
17. [Testing Strategy](#17-testing-strategy)
18. [Deployment & CI/CD](#18-deployment--cicd)
19. [Appendix — Index Reference](#19-appendix--index-reference)

---

## 1. Project Overview

**VideoEval** is a multi-tenant, AI-powered platform that allows educational institutions to assign, collect, and automatically evaluate student video presentations using Google Gemini's multimodal AI capabilities.

### Core Concepts

| Concept | Description |
|---|---|
| **Institution** | Multi-tenancy root. Each school or university department is one institution. All data is partitioned by `institution_id`. |
| **Users** | Four roles: `super_admin` (platform operator), `admin` (principal), `staff` (teacher/coordinator), `student` |
| **Classroom** | Organisational unit. One class coordinator (staff) owns it; additional teachers and students are enrolled. |
| **Assignment** | A task posted inside a classroom. Teachers define a rubric; students submit videos. |
| **Evaluation** | An AI pipeline (Gemini) transcribes the video, checks factual accuracy, analyses frames, and produces a weighted score. |
| **Grade** | A teacher-finalised mark (approve or override the AI score) that is released to the student. |

### Implementation Scope (This Document)

This spec covers **Domains 1–3** only. Domains 4–7 (submissions, AI pipeline, grading, infrastructure) are addressed in separate documents.

```
Domain 1 — Auth & Identity      → institutions, users, refresh_tokens
Domain 2 — Classrooms           → classrooms, classroom_members, student_invitations
Domain 3 — Assignments          → assignments, rubric_criteria, assignment_attachments
```

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Client Layer                                  │
│        Web App (React/Next.js)  ·  Mobile (React Native)               │
└───────────────────────────┬─────────────────────────────────────────────┘
                            │ HTTPS / REST
┌───────────────────────────▼─────────────────────────────────────────────┐
│                      API Gateway / Load Balancer                        │
│                     (NGINX · SSL Termination · Rate Limiting)           │
└───────────────────────────┬─────────────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────────────┐
│                    Express.js API Server (Node.js)                      │
│                                                                         │
│  ┌────────────┐  ┌─────────────┐  ┌────────────┐  ┌────────────────┐  │
│  │  Auth      │  │ Classrooms  │  │ Assignments│  │ Notifications  │  │
│  │  Router    │  │ Router      │  │ Router     │  │ Router         │  │
│  └─────┬──────┘  └──────┬──────┘  └─────┬──────┘  └───────┬────────┘  │
│        │                │               │                   │           │
│  ┌─────▼────────────────▼───────────────▼───────────────────▼────────┐  │
│  │              Service Layer (Business Logic)                        │  │
│  └─────┬──────────────────────────────────────────────────────┬──────┘  │
│        │                                                       │         │
│  ┌─────▼──────┐  ┌──────────────┐  ┌────────────────────┐   │         │
│  │ PostgreSQL │  │    Redis     │  │  AWS S3 / GCS      │   │         │
│  │ (Primary   │  │  (Cache +    │  │  (Object Storage)  │   │         │
│  │  DB)       │  │   Sessions)  │  │                    │   │         │
│  └────────────┘  └──────────────┘  └────────────────────┘   │         │
│                                                               │         │
│  ┌────────────────────────────────────────────────────────────▼──────┐  │
│  │              Email Service (SES / SendGrid)                       │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| API style | REST (JSON) | Simple, cacheable, mobile-friendly |
| Auth tokens | JWT (access 15 min) + opaque refresh (7 days) | Stateless API + server-side revocation capability |
| Session state | Redis | Fast O(1) blacklist/lockout checks without DB queries |
| DB migrations | Flyway | Version-controlled, ordered, transactional migrations |
| Multi-tenancy | Row-level (institution_id) | Simpler ops vs schema-per-tenant |
| File storage | S3/GCS with pre-signed URLs | Never stream files through API; client uploads direct |

---

## 3. Tech Stack & Rationale

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Runtime | Node.js | 20 LTS | Active LTS; native `crypto` module for token generation |
| Framework | Express.js | 4.x | Minimal, battle-tested, rich middleware ecosystem |
| Language | JavaScript (ES2022) / TypeScript | ES2022 | Use TypeScript for type safety in production |
| Database | PostgreSQL | 16 | JSONB, partial indexes, constraint triggers |
| DB Migrations | Flyway | 10.x | Java-based; handles transactional migrations reliably |
| Cache / Queue | Redis | 7.x | Token blacklist, login lockout, pub/sub |
| ORM / Query | `pg` (node-postgres) | 8.x | Direct SQL for full query control and index utilisation |
| Password Hash | `bcryptjs` | 2.x | bcrypt cost ≥ 12 |
| JWT | `jsonwebtoken` | 9.x | HS256 (access) / RS256 (refresh) |
| Validation | `zod` | 3.x | Schema-first validation with TypeScript inference |
| Object Storage | `@aws-sdk/client-s3` | 3.x | Pre-signed PUT/GET URLs |
| Email | `@aws-sdk/client-ses` or `@sendgrid/mail` | — | Transactional emails |
| Logging | `pino` | 8.x | Structured JSON logs; low overhead |
| Testing | `jest` + `supertest` | — | Unit + integration tests |
| Process Manager | PM2 | — | Cluster mode, zero-downtime restarts |

---

## 4. Project Structure

```
videoeval-api/
├── flyway/
│   ├── flyway.conf                     # Flyway configuration
│   └── migrations/
│       ├── V001__extensions.sql
│       ├── V002__shared_functions.sql
│       ├── V003__domain1_institutions.sql
│       ├── V004__domain1_users.sql
│       ├── V005__domain1_refresh_tokens.sql
│       ├── V006__domain2_classrooms.sql
│       ├── V007__domain2_classroom_members.sql
│       ├── V008__domain2_student_invitations.sql
│       ├── V009__domain3_assignments.sql
│       ├── V010__domain3_rubric_criteria.sql
│       ├── V011__domain3_assignment_attachments.sql
│       ├── V012__indexes_domains1_to_3.sql
│       └── V013__seed_data.sql
│
├── src/
│   ├── config/
│   │   ├── app.config.ts               # App-wide constants
│   │   ├── db.config.ts                # PostgreSQL pool configuration
│   │   ├── redis.config.ts             # Redis client setup
│   │   └── s3.config.ts                # S3/GCS client setup
│   │
│   ├── db/
│   │   ├── pool.ts                     # pg Pool singleton
│   │   └── transaction.ts              # withTransaction() helper
│   │
│   ├── middleware/
│   │   ├── authenticate.middleware.ts  # JWT verification; attaches req.user
│   │   ├── authorize.middleware.ts     # Role-based access control
│   │   ├── institution.middleware.ts   # Tenant isolation guard
│   │   ├── rateLimit.middleware.ts     # Per-route rate limiters
│   │   ├── validate.middleware.ts      # Zod schema validation
│   │   └── errorHandler.middleware.ts  # Global error handler
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.router.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.repository.ts
│   │   │   └── auth.schema.ts          # Zod schemas
│   │   │
│   │   ├── institutions/
│   │   │   ├── institutions.router.ts
│   │   │   ├── institutions.controller.ts
│   │   │   ├── institutions.service.ts
│   │   │   ├── institutions.repository.ts
│   │   │   └── institutions.schema.ts
│   │   │
│   │   ├── users/
│   │   │   ├── users.router.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── users.repository.ts
│   │   │   └── users.schema.ts
│   │   │
│   │   ├── classrooms/
│   │   │   ├── classrooms.router.ts
│   │   │   ├── classrooms.controller.ts
│   │   │   ├── classrooms.service.ts
│   │   │   ├── classrooms.repository.ts
│   │   │   └── classrooms.schema.ts
│   │   │
│   │   ├── classroom-members/
│   │   │   ├── members.router.ts
│   │   │   ├── members.controller.ts
│   │   │   ├── members.service.ts
│   │   │   └── members.repository.ts
│   │   │
│   │   ├── invitations/
│   │   │   ├── invitations.router.ts
│   │   │   ├── invitations.controller.ts
│   │   │   ├── invitations.service.ts
│   │   │   ├── invitations.repository.ts
│   │   │   └── invitations.schema.ts
│   │   │
│   │   └── assignments/
│   │       ├── assignments.router.ts
│   │       ├── assignments.controller.ts
│   │       ├── assignments.service.ts
│   │       ├── assignments.repository.ts
│   │       ├── assignments.schema.ts
│   │       ├── rubric.repository.ts
│   │       └── attachments.repository.ts
│   │
│   ├── shared/
│   │   ├── errors/
│   │   │   ├── AppError.ts             # Base error class
│   │   │   ├── NotFoundError.ts
│   │   │   ├── UnauthorizedError.ts
│   │   │   ├── ForbiddenError.ts
│   │   │   └── ValidationError.ts
│   │   ├── utils/
│   │   │   ├── crypto.util.ts          # Token generation, hashing
│   │   │   ├── pagination.util.ts      # Cursor-based pagination
│   │   │   ├── response.util.ts        # Standard API response wrapper
│   │   │   └── date.util.ts
│   │   └── types/
│   │       ├── express.d.ts            # Extend Express Request with req.user
│   │       └── common.types.ts
│   │
│   ├── jobs/
│   │   └── cleanup.job.ts              # Nightly: expire tokens, invitations, soft-delete PII
│   │
│   ├── app.ts                          # Express app factory (no listen)
│   └── server.ts                       # HTTP server entry point
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── .env.example
├── .eslintrc.json
├── tsconfig.json
├── jest.config.ts
└── package.json
```

---

## 5. Environment Configuration

```bash
# .env.example — copy to .env and fill values

# === Application ===
NODE_ENV=development                        # development | production | test
PORT=3000
API_PREFIX=/api/v1
CORS_ORIGIN=http://localhost:3001           # Comma-separated for multiple origins

# === PostgreSQL ===
DB_HOST=localhost
DB_PORT=5432
DB_NAME=videoeval
DB_USER=videoeval_app
DB_PASSWORD=<strong-password>
DB_POOL_MIN=2
DB_POOL_MAX=20
DB_SSL=false                               # true in production (RDS/Cloud SQL)

# === Redis ===
REDIS_URL=redis://localhost:6379
REDIS_KEY_PREFIX=ve:                        # All keys namespaced under ve:

# === JWT ===
JWT_ACCESS_SECRET=<min-256-bit-random-hex>
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=<different-min-256-bit-random-hex>
JWT_REFRESH_EXPIRY=7d

# === Bcrypt ===
BCRYPT_ROUNDS=12

# === Invitations ===
INVITE_TOKEN_EXPIRY_DAYS=7
APP_BASE_URL=https://app.videoeval.com     # Used in invitation email links

# === Object Storage ===
STORAGE_PROVIDER=s3                        # s3 | gcs
AWS_REGION=ap-south-1
AWS_S3_BUCKET=videoeval-media
AWS_ACCESS_KEY_ID=<key>
AWS_SECRET_ACCESS_KEY=<secret>
PRESIGNED_URL_EXPIRY_SECONDS=7200          # 2 hours for uploads; 900 for downloads

# === Email ===
EMAIL_PROVIDER=ses                         # ses | sendgrid
AWS_SES_REGION=ap-south-1
EMAIL_FROM=noreply@videoeval.com
SENDGRID_API_KEY=<optional>

# === Rate Limiting ===
RATE_LIMIT_WINDOW_MS=60000                 # 1 minute
RATE_LIMIT_AUTH_MAX=10                     # Auth endpoints: 10 req/min
RATE_LIMIT_API_MAX=200                     # General: 200 req/min

# === Logging ===
LOG_LEVEL=info                             # trace | debug | info | warn | error
LOG_PRETTY=true                            # false in production (structured JSON)
```

### Configuration Module

```typescript
// src/config/app.config.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']),
  PORT: z.coerce.number().default(3000),
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string(),
  DB_USER: z.string(),
  DB_PASSWORD: z.string(),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_MAX: z.coerce.number().default(20),
  REDIS_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().min(10).max(14).default(12),
  INVITE_TOKEN_EXPIRY_DAYS: z.coerce.number().default(7),
});

// Parse and throw at startup if any required var is missing
export const config = envSchema.parse(process.env);
```

---

## 6. Database Design — Domains 1–3

All tables use:
- **UUID v4** primary keys (`gen_random_uuid()` from pgcrypto)
- **`created_at` / `updated_at`** timestamps maintained by DB triggers
- **`TIMESTAMPTZ`** (timezone-aware) for all timestamps
- **Soft delete** via `deleted_at` / `removed_at` where applicable

### 6.1 Domain 1 — Auth & Identity

#### Table: `institutions`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | Primary key |
| `name` | `VARCHAR(255)` | `NOT NULL` | Display name (e.g. "St. Xavier's College") |
| `domain` | `VARCHAR(255)` | nullable | Email domain restriction (e.g. `school.edu`). If set, only `@school.edu` addresses may register as staff. `NULL` = no restriction. |
| `storage_bucket_name` | `VARCHAR(255)` | nullable | Per-institution S3/GCS bucket override. `NULL` = platform default. |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | `FALSE` suspends all logins for this institution without deleting data. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-set at insert. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-maintained by trigger `trg_institutions_updated_at`. |
| `created_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Added via `ALTER TABLE` in V004 to resolve circular FK. `NULL` for bootstrap. |
| `updated_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Added via `ALTER TABLE` in V004. |

**Triggers:** `trg_institutions_updated_at` (BEFORE UPDATE → `fn_set_updated_at`)

---

#### Table: `users`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | Primary key |
| `institution_id` | `UUID` | `FK → institutions(id) ON DELETE RESTRICT` | `NULL` only for `super_admin`. All other roles must have an institution. |
| `email` | `VARCHAR(255)` | `NOT NULL · UNIQUE` | Plaintext. Used as login identifier. |
| `password_hash` | `VARCHAR(255)` | nullable | bcrypt (cost ≥ 12). `NULL` for OAuth-only accounts. |
| `full_name` | `VARCHAR(255)` | `NOT NULL` | Display name. |
| `role` | `VARCHAR(20)` | `NOT NULL · CHECK IN (super_admin, admin, staff, student)` | Determines platform permissions. |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | `FALSE` blocks login without deletion. |
| `is_email_verified` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | `TRUE` after confirmation link clicked. |
| `oauth_provider` | `VARCHAR(50)` | nullable | Currently `'google'` or `NULL`. |
| `oauth_subject` | `VARCHAR(255)` | nullable | Google `sub` claim (globally unique per provider). |
| `last_login_at` | `TIMESTAMPTZ` | nullable | Updated on every successful login. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-maintained by trigger. |
| `deleted_at` | `TIMESTAMPTZ` | nullable | GDPR soft delete. Nightly job clears PII 30 days post-deletion. |
| `created_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | `NULL` for self-registered users (invitation flow). |
| `updated_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | |

**Unique Constraints:**
- `uq_users_email` → `(email)`
- `uq_users_oauth` → `(oauth_provider, oauth_subject)`

**Check Constraints:**
- `chk_users_role_inst` → `role = 'super_admin' OR institution_id IS NOT NULL`

**Triggers:** `trg_users_updated_at` (BEFORE UPDATE → `fn_set_updated_at`)

**Role Hierarchy:**

```
super_admin
    └── admin  (per institution)
        └── staff  (teacher / coordinator)
            └── student
```

| Role | Can Do |
|---|---|
| `super_admin` | All institutions, all data, manage prompt templates, create admins |
| `admin` | Own institution: manage staff accounts, view all classrooms/grades |
| `staff` | Own classrooms: create classrooms, publish assignments, grade submissions |
| `student` | Own classrooms: submit videos, view own released grades |

---

#### Table: `refresh_tokens`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `user_id` | `UUID` | `NOT NULL · FK → users(id) ON DELETE CASCADE` | Session owner. |
| `token_hash` | `VARCHAR(64)` | `NOT NULL · UNIQUE` | SHA-256 of raw 256-bit token bytes. Raw token is never stored. |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | 7 days from issue time. |
| `revoked_at` | `TIMESTAMPTZ` | nullable | `NULL` = active. Set on logout, password change, admin deactivation, or token rotation. |
| `ip_address` | `INET` | nullable | Client IP at login time (IPv4/IPv6). |
| `user_agent` | `TEXT` | nullable | Browser/app User-Agent string. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**Why store a hash, not the raw token:**  
If this table were leaked (SQL injection, backup breach, insider threat), the SHA-256 hashes cannot be reversed to valid tokens. The raw bytes exist only in memory at the moment of issuance.

---

### 6.2 Domain 2 — Classrooms & Enrollment

#### Table: `classrooms`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `coordinator_id` | `UUID` | `NOT NULL · FK → users(id) ON DELETE RESTRICT` | The staff user who created and owns this classroom. Full control. |
| `institution_id` | `UUID` | `NOT NULL · FK → institutions(id) ON DELETE RESTRICT` | Tenant partition. |
| `name` | `VARCHAR(255)` | `NOT NULL` | Display name (e.g. "Class 10-A · 2025–26"). |
| `subject_code` | `VARCHAR(50)` | nullable | Optional code (e.g. `CS101`, `BIO201`). |
| `description` | `TEXT` | nullable | Optional description shown to students. |
| `join_code` | `VARCHAR(12)` | `NOT NULL · UNIQUE` | Short random alphanumeric for student self-enrollment (e.g. `XK7P2Q`). |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'active' · CHECK IN (active, archived, deleted)` | Lifecycle state. Enforced by `trg_classroom_status_transition`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-maintained by trigger. |
| `archived_at` | `TIMESTAMPTZ` | nullable | Auto-stamped by trigger when status transitions to `archived`. |
| `created_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Audit — same as `coordinator_id` at creation. |
| `updated_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | |

**Status State Machine:**

```
active ──► archived ──► deleted
  │                       ▲
  └───────────────────────┘ (direct active → deleted also allowed)

Blocked by trigger: archived → active (forbidden)
                    deleted  → any   (terminal state)
```

**Triggers:**
- `trg_classrooms_updated_at` (BEFORE UPDATE → `fn_set_updated_at`)
- `trg_classroom_status_transition` (BEFORE UPDATE OF status → `fn_validate_classroom_status_transition`)

---

#### Table: `classroom_members`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `classroom_id` | `UUID` | `NOT NULL · FK → classrooms(id) ON DELETE CASCADE` | |
| `user_id` | `UUID` | `NOT NULL · FK → users(id) ON DELETE CASCADE` | |
| `role` | `VARCHAR(20)` | `NOT NULL · CHECK IN (teacher, student)` | `teacher` = staff added by coordinator. `student` = enrolled learner. |
| `joined_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | When membership was created. |
| `removed_at` | `TIMESTAMPTZ` | nullable | Soft removal. `NULL` = active member. Historical submissions preserved. |
| `invited_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Which coordinator/teacher enrolled this user. |
| `updated_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Who last changed this membership row. |

**Unique Constraint:** `uq_classroom_member` → `(classroom_id, user_id)`

> **Note:** The class coordinator is **not** stored here. They are tracked via `classrooms.coordinator_id`. This separates elevated coordinator permissions from regular teacher-member permissions.

---

#### Table: `student_invitations`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `classroom_id` | `UUID` | `NOT NULL · FK → classrooms(id) ON DELETE CASCADE` | Which classroom this invite grants access to. |
| `email` | `VARCHAR(255)` | `NOT NULL` | Target student's email (plaintext). Invitation email sent here. |
| `email_hash` | `VARCHAR(64)` | `NOT NULL` | HMAC-SHA256 of lowercase email. Used **only** for duplicate-invite detection — avoids scanning plaintext emails in an indexed query. |
| `token` | `VARCHAR(255)` | `NOT NULL · UNIQUE` | URL-safe base64 of 32 cryptographically random bytes (256-bit entropy). Single-use. |
| `invited_by` | `UUID` | `NOT NULL · FK → users(id) ON DELETE RESTRICT` | Coordinator or teacher who sent the invite. |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'pending' · CHECK IN (pending, accepted, expired, revoked)` | Lifecycle state. |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW() + INTERVAL '7 days'` by default. |
| `accepted_at` | `TIMESTAMPTZ` | nullable | Set when student completes registration. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

---

### 6.3 Domain 3 — Assignments

#### Table: `assignments`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `classroom_id` | `UUID` | `NOT NULL · FK → classrooms(id) ON DELETE CASCADE` | Parent classroom. |
| `created_by` | `UUID` | `NOT NULL · FK → users(id) ON DELETE RESTRICT` | Coordinator or teacher who created it. |
| `updated_by` | `UUID` | `FK → users(id) ON DELETE SET NULL` | Audit. |
| `title` | `VARCHAR(500)` | `NOT NULL` | Assignment title shown to students. |
| `description` | `TEXT` | `NOT NULL` | **Critical field.** Sent verbatim to Gemini as evaluation context. Must clearly describe expected video content, required subtopics, and scope. |
| `total_marks` | `INT` | `NOT NULL · CHECK > 0` | Maximum marks. AI output is scaled to this value. |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'draft' · CHECK IN (draft, published, closed, archived)` | Lifecycle state. |
| `deadline` | `TIMESTAMPTZ` | `NOT NULL` | Effective/current deadline. Class-wide only (no per-student extensions). |
| `original_deadline` | `TIMESTAMPTZ` | nullable | Immutable snapshot of deadline at first publish. Set by trigger; never overwritten. |
| `allow_resubmission` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | `TRUE` = students may resubmit (versioned). `FALSE` = one submission only. |
| `weight_content_relevance` | `DECIMAL(5,2)` | `NOT NULL DEFAULT 50.00` | AI scoring weight for content relevance (0–100). |
| `weight_factual_accuracy` | `DECIMAL(5,2)` | `NOT NULL DEFAULT 30.00` | AI scoring weight for factual accuracy. |
| `weight_visual_relevance` | `DECIMAL(5,2)` | `NOT NULL DEFAULT 20.00` | AI scoring weight for visual relevance. |
| `published_at` | `TIMESTAMPTZ` | nullable | Auto-stamped by trigger on first publish. Immutable. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Auto-maintained by trigger. |

**Check Constraints:**
- `chk_assignment_weights_sum` → `ROUND(w_content + w_factual + w_visual, 2) = 100.00`
- `chk_original_deadline_not_after_current` → `original_deadline IS NULL OR original_deadline <= deadline`

**Assignment Lifecycle:**

```
         draft ──────────────────► published ──► closed
           ▲         unpublish ◄──/              │
           │       (before any submissions)       │
           │                                      ▼
           └─────────────────────────────────► archived
```

**Triggers:**
- `trg_assignments_updated_at`
- `trg_assignments_capture_original_deadline` (→ `fn_capture_original_deadline`)
- `trg_assignment_published_at` (→ `fn_set_assignment_published_at`)

---

#### Table: `rubric_criteria`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `assignment_id` | `UUID` | `NOT NULL · FK → assignments(id) ON DELETE CASCADE` | Parent assignment. |
| `name` | `VARCHAR(255)` | `NOT NULL` | Short student-facing criterion name (e.g. `"Content Coverage"`). |
| `description` | `TEXT` | nullable | **Included in Gemini prompt.** Write as an instruction: *"The student must explain X, demonstrate Y, and reference Z."* |
| `weight_percentage` | `DECIMAL(5,2)` | `NOT NULL · CHECK > 0 AND <= 100` | Percentage contribution. Sum per assignment must = 100 (enforced by constraint trigger). |
| `sort_order` | `INT` | `NOT NULL DEFAULT 0` | Display and prompt order (ASC). |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**Constraint Trigger:** `trg_rubric_weight_validation` (AFTER INSERT OR UPDATE, DEFERRABLE INITIALLY DEFERRED → `fn_validate_rubric_weights`)

> The trigger is **deferred** so that inserting an entire rubric in one transaction (e.g. three criteria of 33.33% each) succeeds — the weight check fires at `COMMIT`, not after each row.

---

#### Table: `assignment_attachments`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK DEFAULT gen_random_uuid()` | |
| `assignment_id` | `UUID` | `NOT NULL · FK → assignments(id) ON DELETE CASCADE` | |
| `file_name` | `VARCHAR(500)` | `NOT NULL` | Sanitised original filename for UI display. |
| `storage_key` | `VARCHAR(1000)` | `NOT NULL` | S3/GCS object key. Pattern: `attachments/{institution_id}/{assignment_id}/{attachment_id}_{filename}` |
| `file_size_bytes` | `BIGINT` | nullable | Populated after S3 upload confirmation. |
| `mime_type` | `VARCHAR(100)` | nullable | e.g. `application/pdf`, `video/mp4`. |
| `uploaded_by` | `UUID` | `NOT NULL · FK → users(id) ON DELETE RESTRICT` | Which teacher uploaded the file. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | |

**File Access:** Never publicly accessible. API generates **15-minute pre-signed GET URLs** on demand after role verification.

---

### 6.4 Entity Relationship Overview

```
institutions
    │
    ├──< users (institution_id)
    │       │
    │       ├──< refresh_tokens (user_id)
    │       │
    │       └──< classrooms (coordinator_id)
    │               │
    │               ├──< classroom_members (classroom_id)
    │               │       └── user_id → users
    │               │
    │               ├──< student_invitations (classroom_id)
    │               │       └── invited_by → users
    │               │
    │               └──< assignments (classroom_id)
    │                       │
    │                       ├──< rubric_criteria (assignment_id)
    │                       │
    │                       └──< assignment_attachments (assignment_id)
    │                               └── uploaded_by → users
    │
    └── institution_id (FK on classrooms, users, etc.)
```

---

## 7. Flyway Migration Strategy

### Configuration

```properties
# flyway/flyway.conf
flyway.url=jdbc:postgresql://${DB_HOST}:${DB_PORT}/${DB_NAME}
flyway.user=${DB_USER}
flyway.password=${DB_PASSWORD}
flyway.locations=filesystem:./flyway/migrations
flyway.baselineOnMigrate=false
flyway.validateOnMigrate=true
flyway.outOfOrder=false
flyway.cleanDisabled=true
flyway.schemas=public
flyway.table=flyway_schema_history
```

### Migration File Structure

All migration files follow strict naming convention:

```
V{version}__{description}.sql
```

| File | Description | Depends On |
|---|---|---|
| `V001__extensions.sql` | pgcrypto, uuid-ossp, citext | — |
| `V002__shared_functions.sql` | All shared PL/pgSQL trigger functions | V001 |
| `V003__domain1_institutions.sql` | `institutions` table | V002 |
| `V004__domain1_users.sql` | `users` table + circular FK resolution on institutions | V003 |
| `V005__domain1_refresh_tokens.sql` | `refresh_tokens` table | V004 |
| `V006__domain2_classrooms.sql` | `classrooms` table | V004 |
| `V007__domain2_classroom_members.sql` | `classroom_members` table | V006 |
| `V008__domain2_student_invitations.sql` | `student_invitations` table | V007 |
| `V009__domain3_assignments.sql` | `assignments` table | V006 |
| `V010__domain3_rubric_criteria.sql` | `rubric_criteria` table | V009 |
| `V011__domain3_assignment_attachments.sql` | `assignment_attachments` table | V009 |
| `V012__indexes_domains1_to_3.sql` | All 20 secondary indexes for Domains 1–3 | V003–V011 |
| `V013__seed_data.sql` | Dev/staging seed: demo institution, users, classroom, assignment | V012 |

### Running Migrations

```bash
# Run all pending migrations
flyway -configFiles=flyway/flyway.conf migrate

# Validate current migration state
flyway -configFiles=flyway/flyway.conf validate

# Show migration status
flyway -configFiles=flyway/flyway.conf info

# Dry run (show SQL without executing)
flyway -configFiles=flyway/flyway.conf migrate -dryRunOutput=dry_run.sql
```

### Shared PL/pgSQL Functions (V002)

All five functions are defined once in V002 and shared across tables:

| Function | Purpose | Called By |
|---|---|---|
| `fn_set_updated_at()` | Auto-sets `updated_at = NOW()` on every UPDATE | All tables with `updated_at` |
| `fn_validate_rubric_weights()` | Validates rubric weight sum ≤ 100 per assignment | `trg_rubric_weight_validation` |
| `fn_capture_original_deadline()` | Snapshots `deadline → original_deadline` on first publish | `trg_assignments_capture_original_deadline` |
| `fn_set_assignment_published_at()` | Stamps `published_at` on first status → published | `trg_assignment_published_at` |
| `fn_validate_classroom_status_transition()` | Enforces one-way classroom lifecycle; auto-sets `archived_at` | `trg_classroom_status_transition` |

### Circular FK Resolution Pattern

The `institutions ↔ users` circular dependency is resolved across two migration files:

```sql
-- V003: Create institutions WITHOUT created_by / updated_by
CREATE TABLE institutions (id UUID PRIMARY KEY, name VARCHAR(255) NOT NULL, ...);

-- V004: Create users (references institutions)
CREATE TABLE users (id UUID PRIMARY KEY, institution_id UUID REFERENCES institutions(id), ...);

-- V004 (end): Now both tables exist — add the missing FKs to institutions
ALTER TABLE institutions
  ADD COLUMN created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN updated_by UUID REFERENCES users(id) ON DELETE SET NULL;
```

---

## 8. Domain 1 — Auth & Identity Implementation

### 8.1 JWT Strategy

VideoEval uses a **dual-token** auth strategy:

| Token | Type | Storage (Client) | Expiry | Purpose |
|---|---|---|---|---|
| **Access Token** | JWT (HS256) | Memory (JS variable) | 15 minutes | API authentication |
| **Refresh Token** | Opaque random bytes | `HttpOnly` Secure cookie | 7 days | Silent access token rotation |

**Access Token Payload:**

```json
{
  "sub": "user-uuid",
  "email": "user@school.edu",
  "role": "staff",
  "institutionId": "institution-uuid",
  "iat": 1714500000,
  "exp": 1714500900
}
```

**Token Generation:**

```typescript
// src/shared/utils/crypto.util.ts
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '@/config/app.config';

export function generateAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.JWT_ACCESS_SECRET, {
    expiresIn: config.JWT_ACCESS_EXPIRY,
    algorithm: 'HS256',
  });
}

export function generateRefreshToken(): { raw: string; hash: string } {
  const rawBytes = crypto.randomBytes(32);
  const raw = rawBytes.toString('base64url');   // URL-safe, sent to client
  const hash = crypto.createHash('sha256').update(rawBytes).digest('hex');
  return { raw, hash };                          // Only hash is stored in DB
}

export function hashInviteToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hmacEmail(email: string): string {
  return crypto
    .createHmac('sha256', config.JWT_ACCESS_SECRET)
    .update(email.toLowerCase().trim())
    .digest('hex');
}
```

### 8.2 Redis Session Layer

Redis stores two categories of auth data:

| Redis Key Pattern | Type | TTL | Purpose |
|---|---|---|---|
| `ve:access_blacklist:{jti}` | String | Remaining access token lifetime | Revoked access tokens (logout before expiry) |
| `ve:login_fail:{userId}` | Integer (counter) | 15 min (sliding) | Failed login attempt counter |

```typescript
// src/config/redis.config.ts
import { createClient } from 'redis';
import { config } from '@/config/app.config';

export const redisClient = createClient({ url: config.REDIS_URL });
redisClient.on('error', (err) => logger.error({ err }, 'Redis client error'));
await redisClient.connect();
```

### 8.3 Login Lockout (Redis)

Login lockout is managed **entirely in Redis** — no DB columns needed (`failed_login_attempts`, `lockout_until` were intentionally removed from the schema).

```typescript
// src/modules/auth/auth.service.ts

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 900; // 15 minutes

async function checkAndIncrementLoginFailure(userId: string): Promise<void> {
  const key = `ve:login_fail:${userId}`;
  const count = await redisClient.incr(key);
  
  if (count === 1) {
    // First failure — set sliding expiry window
    await redisClient.expire(key, LOGIN_WINDOW_SECONDS);
  }
  
  if (count >= LOGIN_MAX_ATTEMPTS) {
    throw new ForbiddenError(
      `Account temporarily locked. Too many failed login attempts. Try again in 15 minutes.`
    );
  }
}

async function clearLoginFailures(userId: string): Promise<void> {
  await redisClient.del(`ve:login_fail:${userId}`);
}
```

### 8.4 Password & Hashing

```typescript
// src/modules/auth/auth.service.ts
import bcrypt from 'bcryptjs';
import { config } from '@/config/app.config';

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, config.BCRYPT_ROUNDS); // cost = 12
}

export async function verifyPassword(
  plaintext: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}
```

**Password Requirements (enforced by Zod schema):**
- Minimum 8 characters
- At least one uppercase, one lowercase, one digit, one special character
- Maximum 128 characters (prevents bcrypt DoS via very long inputs)

### 8.5 API Endpoints — Auth

#### `POST /api/v1/auth/register`
> Register via invitation token (students only — staff accounts are admin-created)

**Request Body:**
```json
{
  "token": "base64url-invitation-token",
  "fullName": "Jane Smith",
  "password": "SecurePass1!"
}
```

**Logic:**
1. Look up `student_invitations` by token hash where `status = 'pending' AND expires_at > NOW()`
2. Verify token is not expired or revoked
3. Begin transaction:
   - `INSERT INTO users` (role = `student`, `is_email_verified = TRUE`)
   - `INSERT INTO classroom_members` (role = `student`)
   - `UPDATE student_invitations SET status = 'accepted', accepted_at = NOW()`
   - `INSERT INTO notifications` (account_activated)
4. Issue access + refresh tokens

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "email": "...", "fullName": "...", "role": "student" },
    "accessToken": "eyJ..."
  }
}
```
> Refresh token set as `HttpOnly; Secure; SameSite=Strict` cookie.

---

#### `POST /api/v1/auth/login`
> Email + password login for all roles

**Rate limit:** 10 requests/minute per IP  
**Request Body:**
```json
{ "email": "teacher@school.edu", "password": "Password1!" }
```

**Logic:**
1. Fetch user by email (uses `idx_users_email`)
2. Verify user is active and not soft-deleted
3. Check login failure counter in Redis → if ≥ 5 fails in 15 min, return `429`
4. `bcrypt.compare(password, user.password_hash)` → on failure: `incr` Redis counter
5. On success: clear Redis counter, update `last_login_at`, issue tokens, insert `refresh_tokens` row

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "email": "...", "role": "staff", "institutionId": "..." },
    "accessToken": "eyJ..."
  }
}
```

---

#### `POST /api/v1/auth/refresh`
> Silent access token rotation

**Logic:**
1. Read refresh token from `HttpOnly` cookie
2. `SHA-256(token)` → query `refresh_tokens WHERE token_hash = :hash AND revoked_at IS NULL AND expires_at > NOW()`
3. Verify the token owner's account is still active
4. **Rotate:** insert new refresh token row, set `revoked_at = NOW()` on old row
5. Issue new access token + new refresh cookie

**Response `200`:** New `accessToken` in body, new refresh cookie in response headers.

---

#### `POST /api/v1/auth/logout`
> Revoke current session

**Auth:** Bearer token required  
**Logic:**
1. `UPDATE refresh_tokens SET revoked_at = NOW()` for current token hash
2. Optionally blacklist the access token in Redis until its `exp` (if short-lived access tokens are a security concern for the use case)

---

#### `POST /api/v1/auth/logout-all`
> Revoke all sessions for the current user

**Auth:** Bearer token required  
```sql
UPDATE refresh_tokens
SET revoked_at = NOW()
WHERE user_id = :userId AND revoked_at IS NULL;
```

---

#### `POST /api/v1/auth/forgot-password`
> Initiate password reset via email

**Rate limit:** 5 requests/10 minutes per email

---

#### `POST /api/v1/auth/reset-password`
> Complete password reset via token

**Logic after successful reset:**
1. Update `password_hash`
2. Revoke all active refresh tokens for this user (force re-login everywhere)
3. Clear Redis login-failure counter

---

#### `POST /api/v1/auth/google`
> Google OAuth2 / OIDC login

**Logic:**
1. Validate Google ID token (`aud`, `iss`, `exp`, `email_verified`)
2. Find or create user by `(oauth_provider='google', oauth_subject=sub)`
3. Issue access + refresh tokens

---

### 8.6 API Endpoints — Institutions

**Auth:** All institution endpoints require `super_admin` role.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/institutions` | List all institutions (paginated) |
| `POST` | `/api/v1/institutions` | Create new institution |
| `GET` | `/api/v1/institutions/:id` | Get institution detail |
| `PATCH` | `/api/v1/institutions/:id` | Update institution |
| `DELETE` | `/api/v1/institutions/:id` | Deactivate (soft) institution |

**Create Institution Request:**
```json
{
  "name": "St. Xavier's College",
  "domain": "xavier.edu",
  "storageBucketName": null
}
```

---

### 8.7 API Endpoints — Users

| Method | Path | Auth Required | Description |
|---|---|---|---|
| `GET` | `/api/v1/users/me` | Any authenticated | Get own profile |
| `PATCH` | `/api/v1/users/me` | Any authenticated | Update own profile (name, password) |
| `GET` | `/api/v1/institutions/:institutionId/users` | `admin` or `super_admin` | List users in institution (filterable by role) |
| `POST` | `/api/v1/institutions/:institutionId/users` | `admin` or `super_admin` | Create staff/admin account (not students) |
| `GET` | `/api/v1/users/:id` | `admin` or `super_admin` | Get user detail |
| `PATCH` | `/api/v1/users/:id` | `admin` or `super_admin` | Update user (role, active status) |
| `DELETE` | `/api/v1/users/:id` | `admin` or `super_admin` | Soft delete (GDPR — sets `deleted_at`) |

**Tenant Isolation Rule:** `admin` users can only access users within their own `institution_id`. `super_admin` can access all.

---

## 9. Domain 2 — Classrooms & Enrollment Implementation

### 9.1 Permission Model

```
Action                          | super_admin | admin | coordinator | teacher | student
─────────────────────────────────────────────────────────────────────────────────────────
Create classroom                |     ✔       |   ✗   |     ✔       |    ✗    |    ✗
Archive/delete classroom        |     ✔       |   ✗   |     ✔       |    ✗    |    ✗
Add/remove teacher members      |     ✔       |   ✗   |     ✔       |    ✗    |    ✗
Add/remove students             |     ✔       |   ✗   |     ✔       |    ✔    |    ✗
Create assignments              |     ✔       |   ✗   |     ✔       |    ✔    |    ✗
View classroom                  |     ✔       |   ✔   |     ✔       |    ✔    |    ✔
Submit video                    |     ✗       |   ✗   |     ✗       |    ✗    |    ✔
View own grades                 |     ✗       |   ✗   |     ✗       |    ✗    |    ✔
Reset join_code                 |     ✔       |   ✗   |     ✔       |    ✗    |    ✗
```

**Middleware implementation:**

```typescript
// src/middleware/authorize.middleware.ts

// Check if user is coordinator of this classroom
export const requireCoordinator = asyncHandler(async (req, res, next) => {
  const { classroomId } = req.params;
  const classroom = await classroomRepo.findById(classroomId);
  
  if (!classroom) throw new NotFoundError('Classroom not found');
  if (classroom.coordinatorId !== req.user.id && req.user.role !== 'super_admin') {
    throw new ForbiddenError('Only the class coordinator can perform this action');
  }
  req.classroom = classroom;
  next();
});

// Check if user is coordinator OR active teacher member
export const requireTeacherOrCoordinator = asyncHandler(async (req, res, next) => {
  const { classroomId } = req.params;
  const membership = await memberRepo.getMembership(classroomId, req.user.id);
  const classroom = await classroomRepo.findById(classroomId);
  
  const isCoordinator = classroom?.coordinatorId === req.user.id;
  const isTeacher = membership?.role === 'teacher' && !membership.removedAt;
  
  if (!isCoordinator && !isTeacher && req.user.role !== 'super_admin') {
    throw new ForbiddenError('Teacher or coordinator access required');
  }
  next();
});

// Check if user is an active member (any role)
export const requireClassroomMember = asyncHandler(async (req, res, next) => {
  const { classroomId } = req.params;
  const classroom = await classroomRepo.findById(classroomId);
  const membership = await memberRepo.getMembership(classroomId, req.user.id);
  
  const isCoordinator = classroom?.coordinatorId === req.user.id;
  const isMember = membership && !membership.removedAt;
  
  if (!isCoordinator && !isMember && req.user.role !== 'super_admin') {
    throw new ForbiddenError('You are not a member of this classroom');
  }
  next();
});
```

### 9.2 Invitation Flow

```
Coordinator/Teacher                    API                          Student
      │                                 │                               │
      │  POST /classrooms/:id/students  │                               │
      │  body: { emails: [...] }        │                               │
      │────────────────────────────────►│                               │
      │                                 │  1. Validate: classroom active │
      │                                 │  2. For each email:            │
      │                                 │     a. Check duplicate (hash)  │
      │                                 │     b. Generate 32-byte token  │
      │                                 │     c. INSERT invitation row   │
      │                                 │     d. Send invitation email   │
      │◄────────────────────────────────│                               │
      │  { queued: 3, skipped: 1 }      │                               │
      │                                 │       Email: "Join VideoEval"  │
      │                                 │◄──────────────────────────────│
      │                                 │  GET /auth/register?token=... │
      │                                 │  (validate token)             │
      │                                 │◄──────────────────────────────│
      │                                 │  POST /auth/register          │
      │                                 │  { token, fullName, password } │
      │                                 │                               │
      │                                 │  Transaction:                  │
      │                                 │  INSERT users                  │
      │                                 │  INSERT classroom_members      │
      │                                 │  UPDATE invitation → accepted  │
      │                                 │───────────────────────────────►│
      │                                 │  Access token + JWT cookie     │
```

**Duplicate invite detection:**
```typescript
// Before inserting a new invitation:
const emailHash = hmacEmail(email);
const existing = await db.query(
  `SELECT id FROM student_invitations
   WHERE classroom_id = $1 AND email_hash = $2 AND status = 'pending'`,
  [classroomId, emailHash]
);
if (existing.rows.length > 0) {
  // Skip or update existing pending invite
}
```

### 9.3 API Endpoints — Classrooms

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/classrooms` | `staff`, `admin`, `super_admin` | List classrooms accessible to current user |
| `POST` | `/api/v1/classrooms` | `staff` | Create new classroom (requester becomes coordinator) |
| `GET` | `/api/v1/classrooms/:id` | Member | Get classroom detail |
| `PATCH` | `/api/v1/classrooms/:id` | Coordinator | Update classroom (name, description, subject_code) |
| `PATCH` | `/api/v1/classrooms/:id/status` | Coordinator | Transition status (active → archived, etc.) |
| `POST` | `/api/v1/classrooms/:id/join-code/reset` | Coordinator | Generate new join_code |
| `POST` | `/api/v1/classrooms/join` | `student` | Self-enroll using join_code |
| `DELETE` | `/api/v1/classrooms/:id` | Coordinator | Soft-delete classroom (status → deleted) |

**Create Classroom Request:**
```json
{
  "name": "Class 10-A · Biology 2025–26",
  "subjectCode": "BIO201",
  "description": "Advanced Biology class for 10th grade A section."
}
```

**Join Code Generation:**
```typescript
function generateJoinCode(): string {
  // 6 characters from a 32-char alphabet (no ambiguous chars: 0/O, 1/I)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(6))
    .map(b => alphabet[b % alphabet.length])
    .join('');
}
```

**Self-Enrollment via Join Code:**
```json
// POST /api/v1/classrooms/join
{ "joinCode": "XK7P2Q" }
```
Logic: Find classroom by `join_code`, verify `status = 'active'`, verify user is a `student`, insert `classroom_members` row (or re-activate soft-removed row).

---

### 9.4 API Endpoints — Classroom Members

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/classrooms/:id/members` | Member | List all active members (teachers + students) |
| `POST` | `/api/v1/classrooms/:id/teachers` | Coordinator | Add a teacher member (by user ID) |
| `DELETE` | `/api/v1/classrooms/:id/teachers/:userId` | Coordinator | Remove a teacher member (soft) |
| `DELETE` | `/api/v1/classrooms/:id/students/:userId` | Coordinator or Teacher | Remove a student (soft) |

**List Members Response:**
```json
{
  "success": true,
  "data": {
    "coordinator": { "id": "...", "fullName": "Mr. Kumar", "email": "..." },
    "teachers": [{ "id": "...", "fullName": "Ms. Priya", "role": "teacher", "joinedAt": "..." }],
    "students": [{ "id": "...", "fullName": "Alice", "role": "student", "joinedAt": "..." }]
  }
}
```

---

### 9.5 API Endpoints — Invitations

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/classrooms/:id/invitations` | Coordinator or Teacher | Send invitations (JSON array of emails or CSV) |
| `GET` | `/api/v1/classrooms/:id/invitations` | Coordinator or Teacher | List all invitations and their status |
| `DELETE` | `/api/v1/invitations/:id` | Coordinator or Teacher | Revoke a pending invitation |
| `GET` | `/api/v1/invitations/validate` | Public | Validate invitation token (for registration page UI) |

**Send Invitations Request:**
```json
{
  "emails": ["student1@school.edu", "student2@school.edu", "student3@school.edu"]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "queued": 2,
    "skipped": 1,
    "skippedReasons": [{ "email": "student1@school.edu", "reason": "already_invited" }]
  }
}
```

---

## 10. Domain 3 — Assignments Implementation

### 10.1 Assignment Lifecycle

```typescript
// Valid status transitions (enforced in service layer)
const VALID_TRANSITIONS: Record<string, string[]> = {
  draft:     ['published'],
  published: ['draft', 'closed', 'archived'],  // draft only if no submissions yet
  closed:    ['archived'],
  archived:  [],  // terminal
};

function validateStatusTransition(current: string, next: string): void {
  if (!VALID_TRANSITIONS[current]?.includes(next)) {
    throw new BadRequestError(
      `Cannot transition assignment from '${current}' to '${next}'`
    );
  }
}
```

**Auto-close:** A scheduled job runs every 5 minutes to auto-close assignments past deadline:
```sql
UPDATE assignments
SET    status = 'closed', updated_at = NOW()
WHERE  status = 'published'
  AND  deadline < NOW();
```
> Uses index `idx_assignments_deadline_status` (partial on `status = 'published'`).

### 10.2 Rubric Design & AI Context

When an assignment is published, the rubric is serialised for Gemini:

```typescript
// src/modules/assignments/assignments.service.ts

interface RubricCriterion {
  id: string;
  name: string;
  description: string | null;
  weightPercentage: number;
  sortOrder: number;
}

function buildGeminiRubricJson(criteria: RubricCriterion[]): string {
  return JSON.stringify(
    criteria
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(c => ({
        criterion_id: c.id,
        name: c.name,
        weight: c.weightPercentage,
        instructions: c.description ?? `Evaluate the student's coverage of: ${c.name}`,
      }))
  );
}

// Example output:
// [
//   {"criterion_id":"uuid","name":"Causes of Climate Change","weight":40,"instructions":"..."},
//   {"criterion_id":"uuid","name":"Impacts on Ecosystems","weight":35,"instructions":"..."},
//   {"criterion_id":"uuid","name":"Solutions and Mitigation","weight":25,"instructions":"..."}
// ]
```

### 10.3 API Endpoints — Assignments

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/classrooms/:classroomId/assignments` | Member | List assignments in classroom (filtered by role visibility) |
| `POST` | `/api/v1/classrooms/:classroomId/assignments` | Coordinator or Teacher | Create new assignment (starts as `draft`) |
| `GET` | `/api/v1/assignments/:id` | Member | Get assignment detail (includes rubric, attachments) |
| `PATCH` | `/api/v1/assignments/:id` | Coordinator or Teacher (creator) | Update assignment metadata |
| `PATCH` | `/api/v1/assignments/:id/status` | Coordinator or Teacher (creator) | Transition status |
| `PATCH` | `/api/v1/assignments/:id/deadline` | Coordinator or Teacher | Extend deadline (class-wide) |
| `DELETE` | `/api/v1/assignments/:id` | Coordinator | Delete assignment (only if no submissions) |

**Create Assignment Request:**
```json
{
  "title": "Unit 3: Climate Change Presentation",
  "description": "Create a 5–10 minute video presentation explaining the causes, impacts, and potential solutions to climate change. Your video must include: (1) the main greenhouse gases and their sources, (2) at least three documented environmental impacts supported by data, and (3) two or more evidence-based mitigation strategies. Cite scientific sources verbally or on slides.",
  "totalMarks": 100,
  "deadline": "2026-05-15T23:59:00Z",
  "allowResubmission": true,
  "weightContentRelevance": 50,
  "weightFactualAccuracy": 30,
  "weightVisualRelevance": 20,
  "rubricCriteria": [
    {
      "name": "Causes of Climate Change",
      "description": "Student must correctly identify at least 3 greenhouse gases and explain how human activity accelerates warming. Look for: CO₂, methane, nitrous oxide, deforestation, fossil fuels.",
      "weightPercentage": 40,
      "sortOrder": 1
    },
    {
      "name": "Impacts on Ecosystems",
      "description": "Must cite at least 3 specific, data-backed environmental impacts such as sea level rise, species extinction rates, or coral bleaching statistics.",
      "weightPercentage": 35,
      "sortOrder": 2
    },
    {
      "name": "Solutions and Mitigation",
      "description": "Must discuss at least 2 evidence-based solutions including renewable energy, carbon capture technologies, or international climate policy frameworks.",
      "weightPercentage": 25,
      "sortOrder": 3
    }
  ]
}
```

> **Rubric and assignment are created atomically in one transaction.** If rubric weight validation fails, the entire operation rolls back.

**Get Assignment Response (for teachers):**
```json
{
  "success": true,
  "data": {
    "id": "...",
    "title": "Unit 3: Climate Change Presentation",
    "status": "published",
    "deadline": "2026-05-15T23:59:00Z",
    "originalDeadline": "2026-05-15T23:59:00Z",
    "totalMarks": 100,
    "allowResubmission": true,
    "weights": {
      "contentRelevance": 50,
      "factualAccuracy": 30,
      "visualRelevance": 20
    },
    "rubricCriteria": [...],
    "attachments": [...],
    "submissionStats": {
      "total": 28,
      "submitted": 20,
      "evaluated": 18,
      "pending": 2,
      "notSubmitted": 8
    }
  }
}
```

> **For students:** `submissionStats` is omitted. Only published assignments are visible. Response includes student's own submission status.

---

### 10.4 API Endpoints — Rubric Criteria

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/assignments/:id/rubric` | Member | List all rubric criteria for an assignment |
| `POST` | `/api/v1/assignments/:id/rubric` | Coordinator or Teacher | Add a criterion (only if assignment is `draft`) |
| `PATCH` | `/api/v1/assignments/:id/rubric/:criterionId` | Coordinator or Teacher | Update a criterion (only if `draft`) |
| `DELETE` | `/api/v1/assignments/:id/rubric/:criterionId` | Coordinator or Teacher | Delete a criterion (only if `draft`) |
| `PUT` | `/api/v1/assignments/:id/rubric` | Coordinator or Teacher | Replace entire rubric atomically (only if `draft`) |

> **Business rule:** Rubric cannot be modified once an assignment is `published`. Attempting to modify a published assignment's rubric returns `409 Conflict`.

**Bulk Replace Rubric (PUT):**
```typescript
// Atomic replace inside a transaction
async function replaceRubric(assignmentId: string, criteria: CreateCriterionDto[]): Promise<void> {
  await withTransaction(async (client) => {
    // Validate assignment is in draft state
    const assignment = await client.query(
      'SELECT status FROM assignments WHERE id = $1 FOR UPDATE', [assignmentId]
    );
    if (assignment.rows[0].status !== 'draft') {
      throw new ConflictError('Rubric can only be modified while assignment is in draft state');
    }

    // Delete all existing criteria
    await client.query('DELETE FROM rubric_criteria WHERE assignment_id = $1', [assignmentId]);

    // Insert new criteria (deferred constraint trigger validates weights at commit)
    for (const c of criteria) {
      await client.query(
        `INSERT INTO rubric_criteria (assignment_id, name, description, weight_percentage, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [assignmentId, c.name, c.description, c.weightPercentage, c.sortOrder]
      );
    }
    // Constraint trigger fires at commit — rolls back if weights ≠ 100
  });
}
```

---

### 10.5 API Endpoints — Attachments

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/assignments/:id/attachments` | Member | List all attachments |
| `POST` | `/api/v1/assignments/:id/attachments/upload-url` | Coordinator or Teacher | Request pre-signed S3 PUT URL |
| `POST` | `/api/v1/assignments/:id/attachments/:attachmentId/confirm` | Coordinator or Teacher | Confirm upload completed; save metadata row |
| `GET` | `/api/v1/assignments/:id/attachments/:attachmentId/download-url` | Member | Get pre-signed S3 GET URL (15-min expiry) |
| `DELETE` | `/api/v1/assignments/:id/attachments/:attachmentId` | Coordinator or Teacher | Delete attachment (DB row + async S3 delete) |

**Upload Flow:**
```typescript
// Step 1: Request upload URL
// POST /api/v1/assignments/:id/attachments/upload-url
// Body: { fileName: "notes.pdf", mimeType: "application/pdf", fileSizeBytes: 2097152 }
// Response:
{
  "attachmentId": "pre-generated-uuid",
  "uploadUrl": "https://s3.amazonaws.com/...?X-Amz-Signature=...",
  "storageKey": "attachments/inst-id/assign-id/attach-id_notes.pdf",
  "expiresIn": 7200
}

// Step 2: Client uploads directly to S3 using uploadUrl

// Step 3: Confirm
// POST /api/v1/assignments/:id/attachments/attach-id/confirm
// Response: { success: true, data: { id, fileName, fileSize, mimeType, ... } }
```

---

## 11. Middleware Architecture

### Request Pipeline

```
HTTP Request
    │
    ├─ cors()                       # CORS headers
    ├─ helmet()                     # Security headers (CSP, HSTS, etc.)
    ├─ express.json({ limit: '1mb' })
    ├─ express.urlencoded()
    ├─ requestId()                  # Attach X-Request-ID to each request
    ├─ requestLogger()              # Pino HTTP request logging
    ├─ globalRateLimiter()          # General: 200 req/min per IP
    │
    ├─ /api/v1/auth/*
    │       └─ authRateLimiter()   # Stricter: 10 req/min per IP
    │
    ├─ authenticate()               # Verify JWT, attach req.user
    ├─ tenantGuard()                # Ensure req.params.institutionId matches req.user.institutionId
    │
    ├─ [route-specific middleware]
    │       ├─ authorize(roles)
    │       ├─ validate(schema)
    │       └─ requireClassroomMember / requireCoordinator / etc.
    │
    ├─ Controller
    │
    └─ errorHandler()               # Global error → standard JSON response
```

### Authentication Middleware

```typescript
// src/middleware/authenticate.middleware.ts
import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '@/config/app.config';
import { UnauthorizedError } from '@/shared/errors';

export const authenticate: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or malformed Authorization header'));
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, config.JWT_ACCESS_SECRET) as AccessTokenPayload;
    req.user = payload;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Access token expired'));
    } else {
      next(new UnauthorizedError('Invalid access token'));
    }
  }
};

// Optional: allow public routes that optionally attach user if token is present
export const authenticateOptional: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return next();

  try {
    const payload = jwt.verify(authHeader.slice(7), config.JWT_ACCESS_SECRET) as AccessTokenPayload;
    req.user = payload;
  } catch {
    // Not a valid token — proceed as unauthenticated
  }
  next();
};
```

### Role Authorization Middleware

```typescript
// src/middleware/authorize.middleware.ts
import { RequestHandler } from 'express';
import { ForbiddenError } from '@/shared/errors';

export const authorize = (...allowedRoles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new ForbiddenError('Not authenticated'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError(
        `This action requires one of the following roles: ${allowedRoles.join(', ')}`
      ));
    }
    next();
  };
```

### Tenant Isolation Middleware

```typescript
// src/middleware/institution.middleware.ts
// Ensures staff/admin users can only access their own institution's data
export const tenantGuard: RequestHandler = (req, _res, next) => {
  if (req.user?.role === 'super_admin') return next(); // bypasses guard

  const paramInstitutionId = req.params.institutionId;
  if (paramInstitutionId && paramInstitutionId !== req.user?.institutionId) {
    return next(new ForbiddenError('Cross-tenant access denied'));
  }
  next();
};
```

---

## 12. Security Implementation

### HTTP Security Headers

```typescript
// src/app.ts
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      imgSrc:     ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      objectSrc:  ["'none'"],
      frameSrc:   ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000,     // 1 year
    includeSubDomains: true,
    preload: true,
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xContentTypeOptions: true,
  xFrameOptions: { action: 'DENY' },
}));
```

### CORS Configuration

```typescript
import cors from 'cors';

const allowedOrigins = config.CORS_ORIGIN.split(',').map(o => o.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,          // Required for HttpOnly cookie refresh tokens
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  exposedHeaders: ['X-Request-ID'],
  maxAge: 86400,              // Preflight cache: 1 day
}));
```

### Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';

// General API rate limiter
export const apiLimiter = rateLimit({
  windowMs: 60_000,           // 1 minute
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisStore({ sendCommand: (...args) => redisClient.sendCommand(args) }),
  message: { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests' } },
});

// Strict limiter for auth endpoints
export const authLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req) => req.ip + ':auth',
  store: new RedisStore({ sendCommand: (...args) => redisClient.sendCommand(args) }),
});
```

### SQL Injection Prevention

All database queries use **parameterised queries** exclusively. Never use string concatenation to build SQL.

```typescript
// ✅ Correct — parameterised query
const result = await db.query(
  'SELECT * FROM users WHERE email = $1 AND institution_id = $2',
  [email, institutionId]
);

// ❌ NEVER do this
const result = await db.query(
  `SELECT * FROM users WHERE email = '${email}'`   // SQL injection vulnerability
);
```

### Input Sanitization

```typescript
// Sanitise file names before storing
function sanitizeFileName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, '_')  // Allow only safe characters
    .replace(/\.{2,}/g, '.')            // Prevent path traversal (..)
    .slice(0, 255);                     // Enforce max length
}

// Strip control characters from text inputs
function sanitizeText(input: string): string {
  return input.replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
}
```

### Refresh Token Cookie Settings

```typescript
res.cookie('refresh_token', rawRefreshToken, {
  httpOnly: true,          // Not accessible via JavaScript
  secure: true,            // HTTPS only (set false in local dev only)
  sameSite: 'strict',      // CSRF protection
  maxAge: 7 * 24 * 60 * 60 * 1000,   // 7 days in milliseconds
  path: '/api/v1/auth',   // Only sent to auth endpoints
});
```

### Security Checklist

| Control | Implementation |
|---|---|
| Password hashing | bcrypt, cost = 12 |
| Token storage (server) | SHA-256 hash only — never raw token |
| Token transmission | Bearer header (access) · HttpOnly cookie (refresh) |
| Login brute-force | Redis counter; lockout after 5 failures in 15 min |
| SQL injection | Parameterised queries via `node-postgres` |
| XSS | `helmet` CSP headers; React auto-escaping on client |
| CSRF | `SameSite=Strict` cookie; `Origin` header validation |
| CORS | Allowlist-only origins |
| Rate limiting | Redis-backed; per-IP with separate auth limiter |
| HTTPS | Enforced by NGINX; HSTS with preload |
| Multi-tenancy isolation | `institution_id` on every query; middleware tenant guard |
| Soft delete / PII | `deleted_at`; nightly PII anonymisation job |
| Audit trail | `created_by` / `updated_by` on all mutable entities |

---

## 13. Input Validation

All request bodies are validated using **Zod** schemas before reaching the controller.

```typescript
// src/middleware/validate.middleware.ts
import { ZodSchema } from 'zod';
import { RequestHandler } from 'express';
import { ValidationError } from '@/shared/errors';

export const validate = (schema: ZodSchema): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return next(new ValidationError('Validation failed', errors));
    }
    req.body = result.data;  // Replace with parsed + typed data
    next();
  };
```

**Example Schemas:**

```typescript
// src/modules/auth/auth.schema.ts
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').toLowerCase().trim(),
  password: z.string().min(1, 'Password is required').max(128),
});

export const registerSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Must contain at least one digit')
    .regex(/[^A-Za-z0-9]/, 'Must contain at least one special character'),
});

// src/modules/assignments/assignments.schema.ts
const rubricCriterionSchema = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(2000).optional().nullable(),
  weightPercentage: z.number().min(0.01).max(100),
  sortOrder: z.number().int().min(0).default(0),
});

export const createAssignmentSchema = z.object({
  title: z.string().trim().min(1).max(500),
  description: z.string().trim().min(10, 'Please provide a detailed assignment description'),
  totalMarks: z.number().int().min(1).max(10000),
  deadline: z.string().datetime({ offset: true }),
  allowResubmission: z.boolean().default(true),
  weightContentRelevance: z.number().min(0).max(100).default(50),
  weightFactualAccuracy: z.number().min(0).max(100).default(30),
  weightVisualRelevance: z.number().min(0).max(100).default(20),
  rubricCriteria: z.array(rubricCriterionSchema).min(1).max(10),
}).refine(
  data => Math.round((data.weightContentRelevance + data.weightFactualAccuracy + data.weightVisualRelevance) * 100) / 100 === 100,
  { message: 'Scoring weights must sum to exactly 100', path: ['weightContentRelevance'] }
).refine(
  data => {
    const total = data.rubricCriteria.reduce((sum, c) => sum + c.weightPercentage, 0);
    return Math.round(total * 100) / 100 === 100;
  },
  { message: 'Rubric criteria weights must sum to exactly 100', path: ['rubricCriteria'] }
);
```

---

## 14. Error Handling

### Custom Error Classes

```typescript
// src/shared/errors/AppError.ts
export class AppError extends Error {
  constructor(
    public readonly message: string,
    public readonly statusCode: number,
    public readonly code: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

// src/shared/errors/index.ts
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, 'FORBIDDEN');
  }
}
export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 422, 'VALIDATION_ERROR', details);
  }
}
export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}
export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400, 'BAD_REQUEST');
  }
}
export class TooManyRequestsError extends AppError {
  constructor(message = 'Rate limit exceeded. Please try again later.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}
```

### Global Error Handler

```typescript
// src/middleware/errorHandler.middleware.ts
import { ErrorRequestHandler } from 'express';
import { AppError } from '@/shared/errors';
import { logger } from '@/config/logger';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = req.headers['x-request-id'];

  if (err instanceof AppError) {
    // Known operational error — log at warn level
    logger.warn({ err, requestId, path: req.path }, err.message);
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    });
  }

  // PostgreSQL constraint violations
  if (err.code === '23505') {  // unique_violation
    logger.warn({ err, requestId }, 'Database unique constraint violation');
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: 'A record with these values already exists', requestId },
    });
  }
  if (err.code === '23503') {  // foreign_key_violation
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_REFERENCE', message: 'Referenced resource does not exist', requestId },
    });
  }

  // Unknown / programmer error — log full stack at error level
  logger.error({ err, requestId, path: req.path, stack: err.stack }, 'Unhandled error');
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred. Please try again.',
      requestId,
    },
  });
};
```

### Standard API Response Format

```typescript
// src/shared/utils/response.util.ts

// Success
{
  "success": true,
  "data": { ... },
  "meta": {                    // optional — for paginated lists
    "total": 150,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "email", "message": "Invalid email address" }
    ],
    "requestId": "req_01h..."
  }
}
```

---

## 15. Logging

```typescript
// src/config/logger.ts
import pino from 'pino';
import { config } from './app.config';

export const logger = pino({
  level: config.LOG_LEVEL,
  ...(config.LOG_PRETTY
    ? { transport: { target: 'pino-pretty', options: { colorize: true } } }
    : {}),
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
  redact: {
    paths: [
      'req.headers.authorization',   // Never log JWT tokens
      'req.body.password',            // Never log passwords
      'req.body.token',               // Never log invitation tokens
    ],
    censor: '[REDACTED]',
  },
});
```

**Structured log format (production):**
```json
{
  "level": "info",
  "time": "2026-04-20T10:15:30.000Z",
  "requestId": "req_01hsxyz",
  "userId": "user-uuid",
  "institutionId": "inst-uuid",
  "method": "POST",
  "path": "/api/v1/auth/login",
  "statusCode": 200,
  "responseTime": 42,
  "msg": "Login successful"
}
```

---

## 16. Database Query Patterns & Optimization

### Connection Pool

```typescript
// src/db/pool.ts
import { Pool } from 'pg';
import { config } from '@/config/app.config';

export const pool = new Pool({
  host: config.DB_HOST,
  port: config.DB_PORT,
  database: config.DB_NAME,
  user: config.DB_USER,
  password: config.DB_PASSWORD,
  min: config.DB_POOL_MIN,
  max: config.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: config.DB_SSL ? { rejectUnauthorized: true } : false,
  statement_timeout: 10_000,         // Kill slow queries after 10 seconds
  application_name: 'videoeval-api',
});

pool.on('error', (err) => logger.error({ err }, 'Unexpected DB pool error'));
```

### Transaction Helper

```typescript
// src/db/transaction.ts
import { PoolClient } from 'pg';
import { pool } from './pool';

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

### Critical Query Patterns

**Login lookup (hits `idx_users_email`):**
```sql
SELECT id, institution_id, email, password_hash, full_name, role,
       is_active, is_email_verified, oauth_provider, last_login_at
FROM   users
WHERE  email = $1
  AND  deleted_at IS NULL;
```

**Token rotation (hits `idx_refresh_tokens_hash`):**
```sql
SELECT id, user_id, expires_at, revoked_at
FROM   refresh_tokens
WHERE  token_hash = $1
  AND  revoked_at IS NULL
  AND  expires_at > NOW();
```

**Student dashboard — enrolled classrooms (hits `idx_classroom_members_user_role`):**
```sql
SELECT c.id, c.name, c.subject_code, c.join_code, c.status,
       u.full_name AS coordinator_name
FROM   classroom_members cm
JOIN   classrooms c ON c.id = cm.classroom_id
JOIN   users u ON u.id = c.coordinator_id
WHERE  cm.user_id = $1
  AND  cm.role = 'student'
  AND  cm.removed_at IS NULL
  AND  c.status = 'active'
ORDER BY c.name;
```

**Published assignments for a student (hits `idx_assignments_classroom_status`):**
```sql
SELECT a.id, a.title, a.deadline, a.original_deadline, a.total_marks,
       a.allow_resubmission,
       COUNT(rc.id) AS criterion_count
FROM   assignments a
LEFT JOIN rubric_criteria rc ON rc.assignment_id = a.id
WHERE  a.classroom_id = $1
  AND  a.status = 'published'
GROUP BY a.id
ORDER BY a.deadline ASC;
```

**Duplicate invite check (hits `idx_invitations_classroom_email`):**
```sql
SELECT id FROM student_invitations
WHERE  classroom_id = $1
  AND  email_hash = $2
  AND  status = 'pending';
```

### Pagination

```typescript
// src/shared/utils/pagination.util.ts
// Offset-based pagination for list endpoints
export function paginationParams(query: Record<string, string>) {
  const limit = Math.min(parseInt(query.limit ?? '20', 10), 100);
  const offset = parseInt(query.offset ?? '0', 10);
  return { limit, offset };
}

// Usage in SQL:
// LIMIT $2 OFFSET $3
```

---

## 17. Testing Strategy

### Test Structure

```
tests/
├── unit/
│   ├── services/
│   │   ├── auth.service.test.ts        # Token generation, password hashing
│   │   ├── classroom.service.test.ts   # Permission checks, status transitions
│   │   └── assignment.service.test.ts  # Weight validation, lifecycle
│   └── utils/
│       ├── crypto.util.test.ts
│       └── pagination.util.test.ts
│
└── integration/
    ├── setup.ts                        # Test DB (transactions that rollback)
    ├── auth/
    │   ├── login.test.ts
    │   ├── refresh.test.ts
    │   └── register.test.ts
    ├── classrooms/
    │   ├── create-classroom.test.ts
    │   ├── classroom-members.test.ts
    │   └── invitations.test.ts
    └── assignments/
        ├── create-assignment.test.ts
        ├── rubric.test.ts
        └── attachments.test.ts
```

### Integration Test Pattern

```typescript
// tests/integration/setup.ts
// Each test runs inside a transaction that is rolled back after the test
// This keeps the test DB clean without truncating tables

import { pool } from '@/db/pool';

let client: PoolClient;
beforeEach(async () => {
  client = await pool.connect();
  await client.query('BEGIN');
  // Override pool.query to use this client within the test
});

afterEach(async () => {
  await client.query('ROLLBACK');
  client.release();
});
```

### Key Test Cases (Domain 1–3)

| Area | Test Case |
|---|---|
| Auth | Login with correct credentials → 200 + tokens |
| Auth | Login with wrong password → 401; after 5 fails → 429 |
| Auth | Expired access token → 401 |
| Auth | Token rotation invalidates old refresh token |
| Auth | Logout revokes session |
| Registration | Valid invitation token → creates user + membership |
| Registration | Expired token → 422 |
| Registration | Already-accepted token → 422 |
| Classrooms | Coordinator can archive; teacher member cannot |
| Classrooms | Archived → active transition blocked by DB trigger |
| Classrooms | Student can self-enroll via join code |
| Assignments | Rubric weights not summing to 100 → 422 |
| Assignments | Publishing assignment snapshots original_deadline |
| Assignments | Rubric modification blocked after publish → 409 |
| Assignments | Auto-close cron transitions past-deadline assignments |
| Tenant | Admin cannot access another institution's data → 403 |

---

## 18. Deployment & CI/CD

### Environment Tiers

| Environment | DB | Redis | S3 | Notes |
|---|---|---|---|---|
| `development` | Local PostgreSQL | Local Redis | MinIO (local) | Seed data loaded via V013 |
| `staging` | RDS PostgreSQL (t3.medium) | ElastiCache | S3 (staging bucket) | Mirrors production config |
| `production` | RDS PostgreSQL (r6g.large, Multi-AZ) | ElastiCache (cluster) | S3 (prod bucket) | Read replicas for analytics queries |

### Docker Setup

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src/ ./src/
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

```yaml
# docker-compose.yml (development)
services:
  api:
    build: .
    ports: ["3000:3000"]
    depends_on: [db, redis]
    env_file: .env
    volumes: ["./src:/app/src"]       # Hot reload in dev

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: videoeval
      POSTGRES_USER: videoeval_app
      POSTGRES_PASSWORD: devpassword
    volumes: ["pgdata:/var/lib/postgresql/data"]
    ports: ["5432:5432"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  flyway:
    image: flyway/flyway:10
    command: migrate
    volumes: ["./flyway:/flyway/sql"]
    environment:
      FLYWAY_URL: jdbc:postgresql://db:5432/videoeval
      FLYWAY_USER: videoeval_app
      FLYWAY_PASSWORD: devpassword
    depends_on: [db]

volumes:
  pgdata:
```

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: videoeval_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        options: --health-cmd pg_isready
      redis:
        image: redis:7
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run flyway:migrate:test   # Run migrations on test DB
      - run: npm run test:coverage
      - run: npm run lint
      - run: npm run type-check

  deploy-staging:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Run Flyway migrations
        run: flyway -url=$STAGING_DB_URL migrate
      - name: Deploy API
        run: |
          docker build -t videoeval-api:$GITHUB_SHA .
          docker push $ECR_REGISTRY/videoeval-api:$GITHUB_SHA
          # Trigger ECS rolling deployment
```

### Nightly Cleanup Job

```typescript
// src/jobs/cleanup.job.ts
// Runs via cron (e.g. node-cron or ECS scheduled task) at 02:00 daily

export async function runNightlyCleanup(): Promise<void> {
  logger.info('Starting nightly cleanup job');
  
  // 1. Expire pending invitations past their expiry
  await db.query(
    `UPDATE student_invitations
     SET status = 'expired'
     WHERE status = 'pending' AND expires_at < NOW()`
  );

  // 2. Hard-delete expired refresh tokens (older than 30 days since expiry)
  await db.query(
    `DELETE FROM refresh_tokens
     WHERE expires_at < NOW() - INTERVAL '30 days'`
  );

  // 3. Anonymise PII for soft-deleted users (30+ days after deletion)
  await db.query(
    `UPDATE users
     SET email = 'deleted_' || id || '@deleted.videoeval.com',
         full_name = 'Deleted User',
         password_hash = NULL,
         oauth_subject = NULL,
         last_login_at = NULL
     WHERE deleted_at < NOW() - INTERVAL '30 days'
       AND email NOT LIKE 'deleted_%@deleted.videoeval.com'`
  );

  // 4. Auto-close assignments past deadline (belt-and-suspenders alongside the 5-min job)
  await db.query(
    `UPDATE assignments
     SET status = 'closed', updated_at = NOW()
     WHERE status = 'published' AND deadline < NOW()`
  );

  logger.info('Nightly cleanup complete');
}
```

---

## 19. Appendix — Index Reference

Complete index listing for Domains 1–3 (defined in `V012__indexes_domains1_to_3.sql`):

### Domain 1 — Auth & Identity (7 indexes)

| Index Name | Table | Columns | Type | Purpose |
|---|---|---|---|---|
| `idx_institutions_active` | institutions | `(is_active, name)` | B-tree | List all active institutions |
| `idx_users_email` | users | `(email)` | UNIQUE | Login lookup — highest-frequency query |
| `idx_users_institution_role` | users | `(institution_id, role)` WHERE `deleted_at IS NULL` | Partial | List staff/students by institution |
| `idx_users_oauth` | users | `(oauth_provider, oauth_subject)` WHERE `oauth_provider IS NOT NULL` | Unique Partial | OAuth login |
| `idx_users_active_institution` | users | `(institution_id, is_active)` WHERE `deleted_at IS NULL` | Partial | Active user queries |
| `idx_refresh_tokens_hash` | refresh_tokens | `(token_hash)` | UNIQUE | Token rotation (very high frequency) |
| `idx_refresh_tokens_user_active` | refresh_tokens | `(user_id, expires_at)` WHERE `revoked_at IS NULL` | Partial | Force-logout all sessions |
| `idx_refresh_tokens_expired` | refresh_tokens | `(expires_at)` WHERE `revoked_at IS NULL` | Partial | Nightly cleanup |

### Domain 2 — Classrooms & Enrollment (7 indexes)

| Index Name | Table | Columns | Type | Purpose |
|---|---|---|---|---|
| `idx_classrooms_coordinator_status` | classrooms | `(coordinator_id, status)` | B-tree | Coordinator dashboard |
| `idx_classrooms_institution_status` | classrooms | `(institution_id, status)` | B-tree | Institution admin view |
| `idx_classrooms_join_code` | classrooms | `(join_code)` | UNIQUE | Self-enrollment lookup |
| `idx_classroom_members_user_role` | classroom_members | `(user_id, role)` WHERE `removed_at IS NULL` | Partial | Student dashboard (enrolled classrooms) |
| `idx_classroom_members_classroom_role` | classroom_members | `(classroom_id, role)` WHERE `removed_at IS NULL` | Partial | Classroom roster |
| `idx_invitations_token` | student_invitations | `(token)` | UNIQUE | Registration token validation |
| `idx_invitations_classroom_email` | student_invitations | `(classroom_id, email_hash)` WHERE `status = 'pending'` | Partial | Duplicate invite detection |
| `idx_invitations_expiry` | student_invitations | `(expires_at)` WHERE `status = 'pending'` | Partial | Nightly expiry cleanup |

### Domain 3 — Assignments (6 indexes)

| Index Name | Table | Columns | Type | Purpose |
|---|---|---|---|---|
| `idx_assignments_classroom_status` | assignments | `(classroom_id, status, deadline)` | B-tree | Student assignment list (sorted by deadline) |
| `idx_assignments_creator` | assignments | `(created_by, classroom_id)` | B-tree | Teacher's own assignments |
| `idx_assignments_deadline_status` | assignments | `(deadline, status)` WHERE `status = 'published'` | Partial | Auto-close cron job |
| `idx_rubric_criteria_assignment` | rubric_criteria | `(assignment_id, sort_order)` | B-tree | Rubric fetch (display + Gemini prompt) |
| `idx_assignment_attachments` | assignment_attachments | `(assignment_id)` | B-tree | List attachments for an assignment |

---

*End of VideoEval Backend Technical Specification — Domains 1–3*

---

> **Next Document:** `VideoEval_Backend_TechSpec_Domains4-7.md` covers the submission flow, AI evaluation pipeline (Gemini integration), grading module, notifications, and prompt template management.
