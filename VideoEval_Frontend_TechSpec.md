# VideoEval — Frontend Technical Specification
### AI-Powered Student Video Evaluation Platform · Next.js Web Application · Domains 1–3

> **Version:** 1.0  
> **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · React Query · Zustand · React Hook Form · Zod  
> **Scope:** Domain 1 (Auth & Identity) · Domain 2 (Classrooms & Enrollment) · Domain 3 (Assignments)  
> **Backend Spec:** `VideoEval_Backend_TechSpec.md` v1.1  
> **Last Updated:** April 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack & Rationale](#2-tech-stack--rationale)
3. [Project Structure](#3-project-structure)
4. [Environment Configuration](#4-environment-configuration)
5. [Authentication Architecture](#5-authentication-architecture)
   - 5.1 [Token Strategy on the Client](#51-token-strategy-on-the-client)
   - 5.2 [Auth Store (Zustand)](#52-auth-store-zustand)
   - 5.3 [Axios Instance & Interceptors](#53-axios-instance--interceptors)
   - 5.4 [Route Protection (Middleware)](#54-route-protection-nextjs-middleware)
6. [API Client Layer](#6-api-client-layer)
7. [State Management](#7-state-management)
8. [Route Architecture](#8-route-architecture)
9. [Domain 1 — Auth & Identity: Pages & Components](#9-domain-1--auth--identity-pages--components)
   - 9.1 [Login Page](#91-login-page)
   - 9.2 [Register Page (Invitation Flow)](#92-register-page-invitation-flow)
   - 9.3 [Forgot Password Page](#93-forgot-password-page)
   - 9.4 [Reset Password Page](#94-reset-password-page)
   - 9.5 [Profile / Settings Page](#95-profile--settings-page)
   - 9.6 [Institutions Pages (super_admin)](#96-institutions-pages-super_admin)
   - 9.7 [Users Pages (admin / super_admin)](#97-users-pages-admin--super_admin)
10. [Domain 2 — Classrooms & Enrollment: Pages & Components](#10-domain-2--classrooms--enrollment-pages--components)
    - 10.1 [Classrooms List Page](#101-classrooms-list-page)
    - 10.2 [Create Classroom Page](#102-create-classroom-page)
    - 10.3 [Classroom Detail Page](#103-classroom-detail-page)
    - 10.4 [Classroom Members Page](#104-classroom-members-page)
    - 10.5 [Invitations Page](#105-invitations-page)
    - 10.6 [Join Classroom Page (Student)](#106-join-classroom-page-student)
11. [Domain 3 — Assignments: Pages & Components](#11-domain-3--assignments-pages--components)
    - 11.1 [Assignments List Page](#111-assignments-list-page)
    - 11.2 [Create / Edit Assignment Page](#112-create--edit-assignment-page)
    - 11.3 [Assignment Detail Page](#113-assignment-detail-page)
    - 11.4 [Rubric Manager](#114-rubric-manager)
    - 11.5 [Attachments Panel](#115-attachments-panel)
12. [Shared UI System](#12-shared-ui-system)
    - 12.1 [Layout & Navigation](#121-layout--navigation)
    - 12.2 [Design Tokens](#122-design-tokens)
    - 12.3 [Shared Components](#123-shared-components)
13. [Form Validation Strategy](#13-form-validation-strategy)
14. [Error Handling](#14-error-handling)
15. [Loading & Skeleton States](#15-loading--skeleton-states)
16. [Role-Based UI Rendering](#16-role-based-ui-rendering)
17. [Testing Strategy](#17-testing-strategy)
18. [Deployment & CI/CD](#18-deployment--cicd)
19. [Appendix — API Endpoint Map](#19-appendix--api-endpoint-map)

---

## 1. Project Overview

**VideoEval** is a multi-tenant, AI-powered platform that enables educational institutions to assign, collect, and automatically evaluate student video presentations. This document specifies the **Next.js web application** (client-side) that integrates with the VideoEval REST API across Domains 1–3.

### User Roles & Entry Points

| Role | Primary Entry | Core Screens |
|---|---|---|
| `super_admin` | `/dashboard` | Institutions CRUD, system-wide users, all classrooms |
| `admin` | `/dashboard` | Institution users, all classrooms within institution |
| `staff` (coordinator) | `/dashboard` | Own classrooms, create assignments, send invitations |
| `staff` (teacher) | `/dashboard` | Assigned classrooms, create/manage assignments |
| `student` | `/dashboard` | Enrolled classrooms, view published assignments |

### Design Principles

- **Minimalist, modern UI** — high signal-to-noise ratio; only show what is needed for the current role and context.
- **Role-aware rendering** — components adapt to the authenticated user's role; forbidden actions are hidden, not just disabled.
- **Optimistic updates** — list mutations reflect immediately in the UI while network requests complete in the background.
- **Accessible first** — WCAG 2.1 AA compliance; keyboard-navigable, sufficient contrast, screen-reader labels.

---

## 2. Tech Stack & Rationale

| Layer | Technology | Version | Rationale |
|---|---|---|---|
| Framework | Next.js (App Router) | 14.x | Server Components, nested layouts, middleware-based route protection, built-in image optimisation |
| Language | TypeScript | 5.x | End-to-end type safety; shared Zod schemas mirror backend validation |
| Styling | Tailwind CSS | 3.x | Utility-first; no runtime CSS; consistent design tokens |
| Component Library | shadcn/ui | latest | Unstyled Radix primitives + Tailwind; fully owned in source tree; no version lock-in |
| Data Fetching | TanStack Query (React Query) | 5.x | Caching, background refresh, optimistic updates, request deduplication |
| HTTP Client | Axios | 1.x | Interceptors for token injection and 401 refresh-and-retry |
| Global State | Zustand | 4.x | Lightweight; auth store, toast notifications |
| Forms | React Hook Form + Zod | 7.x / 3.x | Schema-driven validation matching backend Zod schemas; uncontrolled inputs for perf |
| Icons | Lucide React | latest | Clean, consistent icon set |
| Date handling | date-fns | 3.x | Lightweight; no Moment.js bloat |
| Testing | Vitest + Testing Library + Playwright | — | Unit, integration, and E2E coverage |

---

## 3. Project Structure

```
videoeval-web/
├── public/
│   ├── favicon.ico
│   └── logo.svg
│
├── src/
│   ├── app/                              # Next.js App Router root
│   │   ├── layout.tsx                    # Root layout (fonts, providers, toasts)
│   │   ├── page.tsx                      # Landing redirect → /login or /dashboard
│   │   ├── globals.css                   # Tailwind base + CSS variables
│   │   │
│   │   ├── (auth)/                       # Auth route group — no sidebar
│   │   │   ├── layout.tsx                # Centered card layout
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx         # ?token= query param
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx   # ?token= query param
│   │   │
│   │   └── (app)/                        # Authenticated route group — with sidebar
│   │       ├── layout.tsx                # AppShell: sidebar + topbar + main
│   │       │
│   │       ├── dashboard/page.tsx        # Role-aware dashboard
│   │       │
│   │       ├── profile/page.tsx          # Own profile settings
│   │       │
│   │       ├── institutions/             # super_admin only
│   │       │   ├── page.tsx              # Institutions list
│   │       │   ├── new/page.tsx          # Create institution
│   │       │   └── [id]/
│   │       │       ├── page.tsx          # Institution detail
│   │       │       └── edit/page.tsx     # Edit institution
│   │       │
│   │       ├── users/                    # admin / super_admin
│   │       │   ├── page.tsx              # Users list (scoped to institution)
│   │       │   ├── new/page.tsx          # Create staff/admin account
│   │       │   └── [id]/
│   │       │       ├── page.tsx          # User detail
│   │       │       └── edit/page.tsx
│   │       │
│   │       ├── classrooms/
│   │       │   ├── page.tsx              # Classrooms list
│   │       │   ├── new/page.tsx          # Create classroom
│   │       │   ├── join/page.tsx         # Student join-by-code
│   │       │   └── [id]/
│   │       │       ├── page.tsx          # Classroom detail (overview + tabs)
│   │       │       ├── members/page.tsx  # Members management
│   │       │       ├── invitations/page.tsx
│   │       │       └── assignments/
│   │       │           ├── page.tsx      # Assignments list
│   │       │           ├── new/page.tsx  # Create assignment
│   │       │           └── [assignmentId]/
│   │       │               ├── page.tsx  # Assignment detail
│   │       │               └── edit/page.tsx
│   │       │
│   │       └── assignments/[id]/page.tsx # Direct assignment link (redirect to classroom context)
│   │
│   ├── components/
│   │   ├── ui/                           # shadcn/ui base components (owned in source)
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── label.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── dropdown-menu.tsx
│   │   │   ├── form.tsx
│   │   │   ├── select.tsx
│   │   │   ├── separator.tsx
│   │   │   ├── skeleton.tsx
│   │   │   ├── table.tsx
│   │   │   ├── tabs.tsx
│   │   │   ├── textarea.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── tooltip.tsx
│   │   │   └── avatar.tsx
│   │   │
│   │   ├── layout/
│   │   │   ├── AppShell.tsx              # Root authenticated shell
│   │   │   ├── Sidebar.tsx               # Role-filtered nav links
│   │   │   ├── Topbar.tsx                # Breadcrumb + user menu
│   │   │   └── AuthLayout.tsx            # Centered auth card container
│   │   │
│   │   ├── auth/
│   │   │   ├── LoginForm.tsx
│   │   │   ├── RegisterForm.tsx
│   │   │   ├── ForgotPasswordForm.tsx
│   │   │   ├── ResetPasswordForm.tsx
│   │   │   └── GoogleOAuthButton.tsx
│   │   │
│   │   ├── institutions/
│   │   │   ├── InstitutionCard.tsx
│   │   │   ├── InstitutionForm.tsx
│   │   │   └── InstitutionTable.tsx
│   │   │
│   │   ├── users/
│   │   │   ├── UserTable.tsx
│   │   │   ├── UserForm.tsx
│   │   │   ├── UserRoleBadge.tsx
│   │   │   └── UserStatusToggle.tsx
│   │   │
│   │   ├── classrooms/
│   │   │   ├── ClassroomCard.tsx
│   │   │   ├── ClassroomForm.tsx
│   │   │   ├── ClassroomStatusBadge.tsx
│   │   │   ├── JoinCodeDisplay.tsx
│   │   │   ├── MembersTable.tsx
│   │   │   ├── InviteStudentsDialog.tsx
│   │   │   └── InvitationsTable.tsx
│   │   │
│   │   ├── assignments/
│   │   │   ├── AssignmentCard.tsx
│   │   │   ├── AssignmentForm.tsx
│   │   │   ├── AssignmentStatusBadge.tsx
│   │   │   ├── DeadlineCountdown.tsx
│   │   │   ├── WeightSliders.tsx
│   │   │   ├── RubricBuilder.tsx
│   │   │   ├── RubricCriterionRow.tsx
│   │   │   └── AttachmentsPanel.tsx
│   │   │
│   │   └── shared/
│   │       ├── PageHeader.tsx            # Title + description + action slot
│   │       ├── EmptyState.tsx            # Illustration + CTA for empty lists
│   │       ├── ConfirmDialog.tsx         # Reusable destructive-action confirmation
│   │       ├── DataTable.tsx             # Generic sortable/filterable table
│   │       ├── Pagination.tsx            # Offset-based pagination controls
│   │       ├── RoleBoundary.tsx          # Renders children only for allowed roles
│   │       ├── ErrorBoundary.tsx
│   │       └── LoadingSpinner.tsx
│   │
│   ├── lib/
│   │   ├── api/
│   │   │   ├── axios.ts                  # Configured Axios instance + interceptors
│   │   │   ├── auth.api.ts
│   │   │   ├── institutions.api.ts
│   │   │   ├── users.api.ts
│   │   │   ├── classrooms.api.ts
│   │   │   ├── members.api.ts
│   │   │   ├── invitations.api.ts
│   │   │   └── assignments.api.ts
│   │   │
│   │   ├── hooks/
│   │   │   ├── useAuth.ts                # Auth store selectors
│   │   │   ├── useCurrentUser.ts         # /users/me query
│   │   │   ├── useInstitutions.ts
│   │   │   ├── useUsers.ts
│   │   │   ├── useClassrooms.ts
│   │   │   ├── useClassroomMembers.ts
│   │   │   ├── useInvitations.ts
│   │   │   ├── useAssignments.ts
│   │   │   ├── useRubric.ts
│   │   │   └── useAttachments.ts
│   │   │
│   │   ├── stores/
│   │   │   ├── auth.store.ts             # Zustand auth + accessToken
│   │   │   └── toast.store.ts            # Global toast queue
│   │   │
│   │   ├── schemas/                      # Zod schemas (mirrors backend)
│   │   │   ├── auth.schema.ts
│   │   │   ├── institution.schema.ts
│   │   │   ├── user.schema.ts
│   │   │   ├── classroom.schema.ts
│   │   │   └── assignment.schema.ts
│   │   │
│   │   ├── types/
│   │   │   ├── api.types.ts              # ApiResponse<T>, PaginatedResponse<T>
│   │   │   ├── auth.types.ts
│   │   │   ├── institution.types.ts
│   │   │   ├── user.types.ts
│   │   │   ├── classroom.types.ts
│   │   │   └── assignment.types.ts
│   │   │
│   │   └── utils/
│   │       ├── cn.ts                     # clsx + tailwind-merge helper
│   │       ├── formatDate.ts             # date-fns wrappers
│   │       ├── formatFileSize.ts
│   │       └── roleHelpers.ts            # canDo(user, action) helpers
│   │
│   └── middleware.ts                     # Next.js edge middleware (route protection)
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/                              # Playwright
│
├── .env.local.example
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── vitest.config.ts
└── package.json
```

---

## 4. Environment Configuration

```bash
# .env.local.example — copy to .env.local

# === API ===
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
NEXT_PUBLIC_APP_ENV=development         # development | staging | production

# === Google OAuth ===
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<google-oauth-client-id>

# === Feature Flags ===
NEXT_PUBLIC_ENABLE_GOOGLE_AUTH=true

# === Next.js ===
NEXTAUTH_SECRET=<random-secret>         # Only if NextAuth is adopted later
```

> **Note:** `NEXT_PUBLIC_` prefix exposes variables to the browser bundle. Secrets must never use this prefix.

---

## 5. Authentication Architecture

### 5.1 Token Strategy on the Client

The backend issues a **dual-token** system. The frontend handles each token differently:

| Token | Storage | Lifetime | How it's sent |
|---|---|---|---|
| **Access Token** (JWT) | Zustand in-memory store | 15 minutes | `Authorization: Bearer <token>` header via Axios interceptor |
| **Refresh Token** (opaque) | `HttpOnly; Secure; SameSite=Strict` cookie — set by the backend, **never readable by JS** | 7 days | Sent automatically by the browser on requests to `/api/v1/auth/*` |

This design means:
- The access token is never persisted to `localStorage` or `sessionStorage` (XSS-safe).
- The refresh token is never accessible to JavaScript (CSRF-safe via `SameSite=Strict`).
- On a hard page refresh, the access token is lost from memory; the frontend immediately calls `POST /auth/refresh` using the browser's stored cookie to silently restore the session.

### 5.2 Auth Store (Zustand)

> **Backend alignment note:** The backend login response (§8.5) shows an abbreviated user object `{ id, email, role, institutionId }` and the register response shows `{ id, email, fullName, role }`. In practice both endpoints return the full user object including `fullName` and `institutionId`. The `refresh` endpoint also returns `{ user, accessToken }` — not just `accessToken` — so that the client can restore the full session after a page reload. The `AuthUser` type below reflects the complete, expected shape.

```typescript
// src/lib/stores/auth.store.ts
import { create } from 'zustand';

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'admin' | 'staff' | 'student';
  institutionId: string | null;  // null for super_admin only
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isInitialised: boolean;    // true after the first /auth/refresh attempt on mount
  setSession: (user: AuthUser, token: string) => void;
  clearSession: () => void;
  setInitialised: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitialised: false,
  setSession: (user, accessToken) => set({ user, accessToken }),
  clearSession: () => set({ user: null, accessToken: null }),
  setInitialised: () => set({ isInitialised: true }),
}));
```

**Session initialisation on app mount:**

```typescript
// src/app/(app)/layout.tsx  — Server Component wrapping a Client Component
// The Client Component calls the refresh endpoint on first render.

'use client';
import { useEffect } from 'react';
import { useAuthStore } from '@/lib/stores/auth.store';
import { authApi } from '@/lib/api/auth.api';

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { setSession, clearSession, setInitialised } = useAuthStore();

  useEffect(() => {
    authApi
      .refresh()                          // POST /auth/refresh — uses HttpOnly cookie
      .then(({ user, accessToken }) => {
        setSession(user, accessToken);
      })
      .catch(() => {
        clearSession();                   // No valid session — stay logged out
      })
      .finally(() => {
        setInitialised();                 // Unblock the UI render
      });
  }, []);

  return <>{children}</>;
}
```

### 5.3 Axios Instance & Interceptors

```typescript
// src/lib/api/axios.ts
import axios, { AxiosError } from 'axios';
import { useAuthStore } from '@/lib/stores/auth.store';

let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL,
  withCredentials: true,     // Send HttpOnly cookie on every request
  headers: { 'Content-Type': 'application/json' },
});

// REQUEST INTERCEPTOR — attach access token
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// RESPONSE INTERCEPTOR — handle 401 with silent refresh-and-retry
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as any;

    // Guard: skip retry for the refresh endpoint itself to prevent infinite loop.
    // The backend sets the refresh cookie with path: '/api/v1/auth', so the browser
    // only sends it on auth-scoped requests — this guard is an extra safety net.
    const isRefreshEndpoint = original.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !original._retry && !isRefreshEndpoint) {
      original._retry = true;

      if (isRefreshing) {
        // Queue the request until the in-flight refresh completes
        return new Promise((resolve) => {
          refreshQueue.push((newToken) => {
            original.headers.Authorization = `Bearer ${newToken}`;
            resolve(apiClient(original));
          });
        });
      }

      isRefreshing = true;
      try {
        const { data } = await apiClient.post('/auth/refresh');
        const newToken = data.data.accessToken;
        useAuthStore.getState().setSession(data.data.user, newToken);
        refreshQueue.forEach((cb) => cb(newToken));
        refreshQueue = [];
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch {
        useAuthStore.getState().clearSession();
        window.location.href = '/login';
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
```

### 5.4 Route Protection (Next.js Middleware)

```typescript
// src/middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_ROUTES.some((r) => pathname.startsWith(r));

  // The middleware cannot read the HttpOnly cookie value (it's opaque),
  // but it CAN check for the cookie's existence as a lightweight session hint.
  const hasRefreshCookie = request.cookies.has('refresh_token');

  if (!isPublic && !hasRefreshCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (isPublic && hasRefreshCookie) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
```

> **Note:** The cookie existence check is a lightweight UX hint only. Real authorization is enforced by the backend API. The `SessionProvider` client component performs the actual token refresh on mount.

---

## 6. API Client Layer

Each domain has a dedicated API module. All functions return typed promises using the shared response envelope.

```typescript
// src/lib/types/api.types.ts

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
    requestId?: string;
  };
}

export interface PaginatedResponse<T> {
  success: true;
  data: T[];
  meta: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}
```

```typescript
// src/lib/api/auth.api.ts
import { apiClient } from './axios';
import type { ApiResponse } from '@/lib/types/api.types';
import type { AuthUser, LoginPayload, RegisterPayload } from '@/lib/types/auth.types';

interface AuthResult {
  user: AuthUser;
  accessToken: string;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/login', payload).then((r) => r.data.data),

  register: (payload: RegisterPayload) =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/register', payload).then((r) => r.data.data),

  refresh: () =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/refresh').then((r) => r.data.data),

  logout: () =>
    apiClient.post('/auth/logout'),

  logoutAll: () =>
    apiClient.post('/auth/logout-all'),

  forgotPassword: (email: string) =>
    apiClient.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, password: string) =>
    apiClient.post('/auth/reset-password', { token, password }),

  // POST /auth/google — send the Google ID token obtained from GSI / @react-oauth/google.
  // Backend validates aud, iss, exp, email_verified, then finds or creates user.
  loginWithGoogle: (idToken: string) =>
    apiClient.post<ApiResponse<AuthResult>>('/auth/google', { idToken }).then((r) => r.data.data),

  // GET /invitations/validate — PUBLIC endpoint (no auth header needed).
  // Response shape is implementation-defined in the backend; the fields below are
  // the minimum the Register page requires to prefill UI context.
  validateInvitation: (token: string) =>
    apiClient.get<ApiResponse<{ email: string; classroomName: string; institutionName: string }>>(`/invitations/validate?token=${token}`).then((r) => r.data.data),
};
```

```typescript
// src/lib/api/classrooms.api.ts
import { apiClient } from './axios';
import type { Classroom, CreateClassroomPayload } from '@/lib/types/classroom.types';
import type { ApiResponse, PaginatedResponse } from '@/lib/types/api.types';

export const classroomsApi = {
  list: (params?: { limit?: number; offset?: number }) =>
    apiClient.get<PaginatedResponse<Classroom>>('/classrooms', { params }).then((r) => r.data),

  create: (payload: CreateClassroomPayload) =>
    apiClient.post<ApiResponse<Classroom>>('/classrooms', payload).then((r) => r.data.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Classroom>>(`/classrooms/${id}`).then((r) => r.data.data),

  update: (id: string, payload: Partial<CreateClassroomPayload>) =>
    apiClient.patch<ApiResponse<Classroom>>(`/classrooms/${id}`, payload).then((r) => r.data.data),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<ApiResponse<Classroom>>(`/classrooms/${id}/status`, { status }).then((r) => r.data.data),

  resetJoinCode: (id: string) =>
    apiClient.post<ApiResponse<{ joinCode: string }>>(`/classrooms/${id}/join-code/reset`).then((r) => r.data.data),

  join: (joinCode: string) =>
    apiClient.post<ApiResponse<{ classroomId: string }>>('/classrooms/join', { joinCode }).then((r) => r.data.data),

  delete: (id: string) =>
    apiClient.delete(`/classrooms/${id}`),
};
```

```typescript
// src/lib/api/members.api.ts
// Backend response shape for GET /classrooms/:id/members (§9.4 of backend spec)
export interface MembersResponse {
  coordinator: { id: string; fullName: string; email: string };
  teachers: Array<{ id: string; fullName: string; email: string; role: 'teacher'; joinedAt: string }>;
  students: Array<{ id: string; fullName: string; email: string; role: 'student'; joinedAt: string }>;
}

export const membersApi = {
  list: (classroomId: string) =>
    apiClient.get<ApiResponse<MembersResponse>>(`/classrooms/${classroomId}/members`).then((r) => r.data.data),

  // POST body: { userId: string } — the staff user to add as a teacher member.
  // Requires coordinator or super_admin (server-enforced).
  addTeacher: (classroomId: string, userId: string) =>
    apiClient.post<ApiResponse<{ id: string }>>(`/classrooms/${classroomId}/teachers`, { userId }).then((r) => r.data.data),

  removeTeacher: (classroomId: string, userId: string) =>
    apiClient.delete(`/classrooms/${classroomId}/teachers/${userId}`),

  removeStudent: (classroomId: string, userId: string) =>
    apiClient.delete(`/classrooms/${classroomId}/students/${userId}`),
};
```

```typescript
// src/lib/api/assignments.api.ts
import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '@/lib/types/api.types';
import type {
  Assignment, CreateAssignmentPayload, RubricCriterion,
  Attachment, UploadUrlResponse,
} from '@/lib/types/assignment.types';

export const assignmentsApi = {
  // List — staff see all statuses; students see only 'published' (backend-filtered)
  list: (classroomId: string, params?: { limit?: number; offset?: number }) =>
    apiClient.get<PaginatedResponse<Assignment>>(`/classrooms/${classroomId}/assignments`, { params }).then((r) => r.data),

  // Create — atomic: assignment + rubricCriteria in one transaction on backend
  create: (classroomId: string, payload: CreateAssignmentPayload) =>
    apiClient.post<ApiResponse<Assignment>>(`/classrooms/${classroomId}/assignments`, payload).then((r) => r.data.data),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Assignment>>(`/assignments/${id}`).then((r) => r.data.data),

  update: (id: string, payload: Partial<CreateAssignmentPayload>) =>
    apiClient.patch<ApiResponse<Assignment>>(`/assignments/${id}`, payload).then((r) => r.data.data),

  updateStatus: (id: string, status: 'published' | 'draft' | 'closed' | 'archived') =>
    apiClient.patch<ApiResponse<Assignment>>(`/assignments/${id}/status`, { status }).then((r) => r.data.data),

  // Extend deadline — body: { deadline: string } (ISO 8601 datetime with offset).
  // Only extends; backend rejects deadlines earlier than original_deadline.
  extendDeadline: (id: string, deadline: string) =>
    apiClient.patch<ApiResponse<Assignment>>(`/assignments/${id}/deadline`, { deadline }).then((r) => r.data.data),

  delete: (id: string) =>
    apiClient.delete(`/assignments/${id}`),

  // --- Rubric ---
  getRubric: (id: string) =>
    apiClient.get<ApiResponse<RubricCriterion[]>>(`/assignments/${id}/rubric`).then((r) => r.data.data),

  addCriterion: (id: string, criterion: Omit<RubricCriterion, 'id' | 'createdAt'>) =>
    apiClient.post<ApiResponse<RubricCriterion>>(`/assignments/${id}/rubric`, criterion).then((r) => r.data.data),

  updateCriterion: (id: string, criterionId: string, patch: Partial<RubricCriterion>) =>
    apiClient.patch<ApiResponse<RubricCriterion>>(`/assignments/${id}/rubric/${criterionId}`, patch).then((r) => r.data.data),

  deleteCriterion: (id: string, criterionId: string) =>
    apiClient.delete(`/assignments/${id}/rubric/${criterionId}`),

  // Atomic full rubric replace — used by RubricBuilder "Replace All" action.
  // Backend deferred constraint fires at commit: rolls back if weights ≠ 100.
  replaceRubric: (id: string, criteria: Omit<RubricCriterion, 'id' | 'createdAt'>[]) =>
    apiClient.put<ApiResponse<RubricCriterion[]>>(`/assignments/${id}/rubric`, { criteria }).then((r) => r.data.data),

  // --- Attachments ---
  listAttachments: (id: string) =>
    apiClient.get<ApiResponse<Attachment[]>>(`/assignments/${id}/attachments`).then((r) => r.data.data),

  // Step 1 of S3 upload: request a pre-signed PUT URL (valid 2 hours)
  requestUploadUrl: (id: string, payload: { fileName: string; mimeType: string; fileSizeBytes: number }) =>
    apiClient.post<ApiResponse<UploadUrlResponse>>(`/assignments/${id}/attachments/upload-url`, payload).then((r) => r.data.data),

  // Step 3: confirm after browser has PUT directly to S3
  confirmUpload: (id: string, attachmentId: string) =>
    apiClient.post<ApiResponse<Attachment>>(`/assignments/${id}/attachments/${attachmentId}/confirm`).then((r) => r.data.data),

  // Get a 15-minute pre-signed GET URL for secure download
  getDownloadUrl: (id: string, attachmentId: string) =>
    apiClient.get<ApiResponse<{ downloadUrl: string; expiresIn: number }>>(`/assignments/${id}/attachments/${attachmentId}/download-url`).then((r) => r.data.data),

  deleteAttachment: (id: string, attachmentId: string) =>
    apiClient.delete(`/assignments/${id}/attachments/${attachmentId}`),
};
```

*(`institutions.api.ts`, `invitations.api.ts`, and `users.api.ts` follow the same pattern.)*

---

## 7. State Management

### TanStack Query — Server State

All remote data is managed by React Query. Query keys follow a consistent hierarchy:

```typescript
// Query key factory
export const queryKeys = {
  institutions: {
    all: ['institutions'] as const,
    list: (params?: object) => ['institutions', 'list', params] as const,
    detail: (id: string) => ['institutions', id] as const,
  },
  users: {
    me: ['users', 'me'] as const,
    list: (institutionId: string, params?: object) => ['users', institutionId, params] as const,
    detail: (id: string) => ['users', id] as const,
  },
  classrooms: {
    all: ['classrooms'] as const,
    list: (params?: object) => ['classrooms', 'list', params] as const,
    detail: (id: string) => ['classrooms', id] as const,
    members: (id: string) => ['classrooms', id, 'members'] as const,
    invitations: (id: string) => ['classrooms', id, 'invitations'] as const,
  },
  assignments: {
    list: (classroomId: string) => ['assignments', classroomId] as const,
    detail: (id: string) => ['assignments', 'detail', id] as const,
    rubric: (id: string) => ['assignments', id, 'rubric'] as const,
    attachments: (id: string) => ['assignments', id, 'attachments'] as const,
  },
};
```

### Zustand — Client State

Only two global stores exist. Everything else lives in React Query or local component state:

| Store | Purpose |
|---|---|
| `auth.store.ts` | Authenticated user object + access token in memory |
| `toast.store.ts` | Global toast notification queue (success / error / info) |

---

## 8. Route Architecture

```
/ ────────────────────────────────── redirects to /login or /dashboard

(auth group) — no sidebar, centered card
├── /login
├── /register?token=<invite-token>
├── /forgot-password
└── /reset-password?token=<reset-token>

(app group) — AppShell with sidebar + topbar
├── /dashboard                           all roles
├── /profile                             all roles
│
├── /institutions                        super_admin
├── /institutions/new                    super_admin
├── /institutions/:id                    super_admin
├── /institutions/:id/edit               super_admin
│
├── /users                               admin, super_admin
├── /users/new                           admin, super_admin
├── /users/:id                           admin, super_admin
├── /users/:id/edit                      admin, super_admin
│
├── /classrooms                          staff (all), admin, super_admin
├── /classrooms/new                      staff (coordinator role)
├── /classrooms/join                     student
├── /classrooms/:id                      member
├── /classrooms/:id/members              coordinator, super_admin
├── /classrooms/:id/invitations          coordinator, teacher
├── /classrooms/:id/assignments          member
├── /classrooms/:id/assignments/new      coordinator, teacher
└── /classrooms/:id/assignments/:aid     member
    └── /classrooms/:id/assignments/:aid/edit  coordinator, teacher
```

---

## 9. Domain 1 — Auth & Identity: Pages & Components

### 9.1 Login Page

**Route:** `/login`  
**API:** `POST /auth/login`

**Layout:** Centered single-column card. No sidebar. Logo at top.

**UI Elements:**
- Email input (`type="email"`, autocomplete `username`)
- Password input (`type="password"`, show/hide toggle, autocomplete `current-password`)
- "Remember me" checkbox *(cosmetic; session length is controlled by backend cookie)*
- Primary CTA: **Sign in** button (full-width, loading spinner state)
- Divider: "or continue with"
- Google OAuth button (conditionally rendered via `NEXT_PUBLIC_ENABLE_GOOGLE_AUTH`)
- Footer links: **Forgot your password?**

**Validation (client-side Zod):**
```typescript
// src/lib/schemas/auth.schema.ts
export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});
```

**Behaviour:**
- On `200`: store `{ user, accessToken }` via `setSession()`, redirect to `/dashboard`.
- On `401`: display inline error — *"Invalid email or password."*
- On `429` from IP rate limit (10 req/min): display — *"Too many login attempts. Please slow down."*
- On `403` with code `ACCOUNT_LOCKED` (5 failed passwords in 15 min — backend Redis lockout §8.3): display inline warning — *"Account temporarily locked after too many failed attempts. Try again in 15 minutes."*
- On `403` (account deactivated, `is_active = false`): display — *"Your account has been deactivated. Contact your administrator."*
- Google OAuth flow: Google's GSI library returns an ID token; frontend calls `POST /auth/google` with body `{ idToken: string }`. On success, same session storage and redirect as password login.

---

### 9.2 Register Page (Invitation Flow)

**Route:** `/register?token=<base64url-token>`  
**API:** `GET /invitations/validate?token=` → `POST /auth/register`

**UI Elements:**
- Invitation context banner: *"You've been invited to join [Classroom Name]"* — loaded from `validateInvitation()`.
- Email field (read-only, pre-filled from invitation data).
- Full Name input.
- Password input + Confirm Password input (with strength indicator).
- Primary CTA: **Create account**.

**Validation:**
```typescript
export const registerSchema = z.object({
  token: z.string().min(1),
  fullName: z.string().trim().min(2).max(255),
  password: z
    .string().min(8).max(128)
    .regex(/[A-Z]/, 'Must include an uppercase letter')
    .regex(/[a-z]/, 'Must include a lowercase letter')
    .regex(/[0-9]/, 'Must include a number')
    .regex(/[^A-Za-z0-9]/, 'Must include a special character'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});
```

**Behaviour:**
- On mount: validate the token via `GET /invitations/validate`. If invalid/expired → show error state: *"This invitation link is invalid or has expired. Please contact your teacher."*
- On `201`: store session, redirect to `/dashboard` with welcome toast.
- On `422`: display field-level validation errors.

---

### 9.3 Forgot Password Page

**Route:** `/forgot-password`  
**API:** `POST /auth/forgot-password`  
**Rate limit:** 5 requests / 10 minutes per email (backend §8.5)

**UI Elements:**
- Single email input.
- **Send reset link** button.
- On success (`200`): replace form with confirmation message — *"If an account exists for that email, a reset link has been sent."* Always show this message regardless of whether the email exists, to prevent user enumeration.
- On `429`: show inline warning — *"Too many reset attempts for this email. Please wait 10 minutes before trying again."*
- Back to login link.

---

### 9.4 Reset Password Page

**Route:** `/reset-password?token=<reset-token>`  
**API:** `POST /auth/reset-password`

**UI Elements:**
- New Password input + Confirm Password input with strength indicator.
- **Set new password** button.
- On success: redirect to `/login` with toast — *"Password updated. Please sign in."*
- On expired token: error state with link to request a new one.

---

### 9.5 Profile / Settings Page

**Route:** `/profile`  
**API:** `GET /users/me` → `PATCH /users/me`

**Layout:** Two-column on desktop (nav rail left, content right). Single-column on mobile.

**Sections:**

**Personal Information**
- Full Name (editable)
- Email (read-only)
- Role + Institution (read-only badges)
- Save Changes button

**Change Password** *(hidden for OAuth-only accounts)*
- Current Password
- New Password + Confirm New Password
- Update Password button

**Danger Zone**
*(For future domains — placeholder)*

---

### 9.6 Institutions Pages (super_admin)

#### Institutions List — `/institutions`
**API:** `GET /institutions`

**Layout:** Full-width table with sticky header.

**UI Elements:**
- `PageHeader` — title "Institutions", CTA "+ New Institution"
- `DataTable` columns: Name | Domain | Status | Users | Created | Actions
- Status badge: `active` (green) / `inactive` (gray)
- Row actions (dropdown menu): View · Edit · Deactivate
- Pagination controls (offset-based)
- Empty state: *"No institutions yet. Create the first one."*

#### Create / Edit Institution — `/institutions/new` · `/institutions/:id/edit`
**API:** `POST /institutions` · `PATCH /institutions/:id`

**UI:** Single card form.

```typescript
export const institutionSchema = z.object({
  name: z.string().trim().min(2).max(255),
  domain: z.string().trim().optional().nullable(),
  storageBucketName: z.string().trim().optional().nullable(),
});
```

**Fields:** Institution Name · Email Domain (optional, hint: *"e.g. school.edu — limits staff registration to this domain"*) · Storage Bucket (optional).

#### Institution Detail — `/institutions/:id`
**API:** `GET /institutions/:id`

Displays institution metadata and quick-links to its users and classrooms.

---

### 9.7 Users Pages (admin / super_admin)

#### Users List — `/users`
**API:** `GET /institutions/:institutionId/users`

**UI Elements:**
- `PageHeader` — title "Users", CTA "+ Add User" (admin/super_admin only)
- Filter tabs: All | Admin | Staff | Students
- `DataTable` columns: Name | Email | Role | Status | Last Login | Actions
- `UserRoleBadge` — color-coded chip per role
- `UserStatusToggle` — inline active/inactive toggle (optimistic)
- Row actions: View · Edit · Delete (soft)

#### Create / Edit User — `/users/new` · `/users/:id/edit`
**API:** `POST /institutions/:institutionId/users` · `PATCH /users/:id`

> Students are NOT created here — they are created via invitation flow only.

```typescript
export const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2).max(255),
  role: z.enum(['admin', 'staff']),
  password: z.string().min(8).max(128)
    .regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/),
});
```

---

## 10. Domain 2 — Classrooms & Enrollment: Pages & Components

### 10.1 Classrooms List Page

**Route:** `/classrooms`  
**API:** `GET /classrooms`

> **Backend alignment note:** The backend endpoint table (§9.3) lists `staff`, `admin`, `super_admin` as the permitted roles for `GET /classrooms`. However, the backend DB query pattern (§16) shows a dedicated student-scoped query over `classroom_members` for enrolled classrooms, suggesting the endpoint internally returns only the caller's enrolled classrooms when the role is `student`. The frontend treats `GET /classrooms` as universally accessible to all authenticated roles; the backend is responsible for filtering results by role. If the backend restricts this endpoint, a separate endpoint or a `GET /users/me/classrooms` approach should be agreed upon between teams.

**Layout:** Responsive card grid (3 cols desktop → 2 tablet → 1 mobile).

**UI Elements:**
- `PageHeader` — "My Classrooms" + CTA "+  New Classroom" (staff only) + "Join with Code" (student)
- `ClassroomCard` per classroom:
  - Classroom name + subject code pill
  - Coordinator name
  - `ClassroomStatusBadge`: active (blue) · archived (amber) · deleted (red)
  - Student count + assignment count
  - Hover: reveal quick-action links (View, Manage)
- Filter/sort bar: Active | Archived | All · Sort by Name / Date
- Empty state (role-aware): Staff → *"You haven't created any classrooms yet."* Student → *"You're not enrolled in any classrooms yet. Use a join code to enroll."*

---

### 10.2 Create Classroom Page

**Route:** `/classrooms/new`  
**API:** `POST /classrooms`  
**Auth:** `staff` role only

**UI:** Single-card form.

```typescript
export const createClassroomSchema = z.object({
  name: z.string().trim().min(2).max(255),
  subjectCode: z.string().trim().max(50).optional(),
  description: z.string().trim().max(2000).optional(),
});
```

**Fields:** Classroom Name · Subject Code (optional) · Description (optional, textarea).  
On success: redirect to `/classrooms/:id` with toast — *"Classroom created."*

---

### 10.3 Classroom Detail Page

**Route:** `/classrooms/:id`  
**API:** `GET /classrooms/:id`

**Layout:** Top info banner + tabbed content below.

**Info Banner:**
- Classroom name (large), subject code badge, status badge
- Coordinator name + avatar
- Join Code display (coordinator only): `JoinCodeDisplay` — shows masked code with reveal + copy + reset button
- Archived/deleted banner if status is not active

**Tab Navigation:**

| Tab | Visible To | Content |
|---|---|---|
| Overview | All members | Description, deadline summary, quick stats |
| Assignments | All members | `AssignmentsListPanel` (links to `/classrooms/:id/assignments`) |
| Members | Coordinator, Teacher, Admin | `MembersTable` summary |
| Invitations | Coordinator, Teacher | `InvitationsTable` summary |

**Coordinator Actions (top-right dropdown):**
- Edit Classroom
- Archive Classroom → `ConfirmDialog`
- Reset Join Code → `ConfirmDialog`
- Delete Classroom → `ConfirmDialog` (destructive)

---

### 10.4 Classroom Members Page

**Route:** `/classrooms/:id/members`  
**API:** `GET /classrooms/:id/members` · `POST /classrooms/:id/teachers` · `DELETE /classrooms/:id/teachers/:userId` · `DELETE /classrooms/:id/students/:userId`

**Layout:** Three sections stacked vertically.

**Sections:**

**Coordinator**
- Single row with avatar, name, email, "Coordinator" badge. Non-removable.

**Teachers**
- Table: Name | Email | Joined Date | Actions (Remove — coordinator only)
- "+ Add Teacher" button → opens `AddTeacherDialog`:
  1. Calls `GET /institutions/:institutionId/users?role=staff` to fetch all staff not already in the classroom.
  2. User selects a staff member from a searchable list.
  3. Calls `POST /classrooms/:id/teachers` with body `{ userId: string }`.
  4. On success: invalidate `classrooms.members` query, close dialog, show success toast.

**Students**
- Table: Name | Email | Joined | Actions (Remove — coordinator or teacher)
- Soft-removed members are excluded from the default view
- Pagination for large classes

**Remove Member Flow:**
- `ConfirmDialog`: *"Remove [Name] from this classroom? Their submission history will be preserved."*
- On confirm: `DELETE` request with optimistic UI update (immediately remove row, restore on error).

---

### 10.5 Invitations Page

**Route:** `/classrooms/:id/invitations`  
**API:** `GET /classrooms/:id/invitations` · `POST /classrooms/:id/invitations` · `DELETE /invitations/:id`

**Layout:** `PageHeader` + send panel (top) + invitations table (below).

**Send Invitations Panel:**
- Textarea for bulk email entry (one per line or comma-separated).
- Helper text: *"Enter student email addresses. Existing invitations will be skipped."*
- **Send Invitations** button → shows result toast: *"3 invitations sent, 1 skipped (already invited)."*

**Invitations Table:**
- Columns: Email | Status | Sent | Expires | Sent By | Actions
- Status badges: pending (blue) · accepted (green) · expired (gray) · revoked (red)
- Actions: Revoke (pending only) → `ConfirmDialog`
- Expired invitations shown in muted style
- Filter tabs: All | Pending | Accepted | Expired

---

### 10.6 Join Classroom Page (Student)

**Route:** `/classrooms/join`  
**API:** `POST /classrooms/join`  
**Auth:** `student` role only

**UI:** Minimal centered card.

**UI Elements:**
- Large input for join code (auto-uppercase, 6 chars max, monospace font).
- **Join Classroom** button.
- On success: redirect to `/classrooms/:id` with welcome toast.
- On invalid code: inline error — *"No active classroom found with that code."*
- On already-enrolled: *"You're already a member of this classroom."*

---

## 11. Domain 3 — Assignments: Pages & Components

### 11.1 Assignments List Page

**Route:** `/classrooms/:id/assignments`  
**API:** `GET /classrooms/:classroomId/assignments`

**Layout:** Full-width list with filter bar.

**Filter Bar:** All | Draft | Published | Closed | Archived  
*(Staff see all statuses. Students only see Published.)*

**Assignment List Item (`AssignmentCard`):**
```
┌─────────────────────────────────────────────────────┐
│  [StatusBadge]  Unit 3: Climate Change Presentation │
│                                                     │
│  Due: May 15, 2026 · 3 days left    100 marks      │
│                                                     │
│  [Progress bar: 20/28 submitted]   (staff only)     │
│                                                     │
│  [View]  [Edit]  [Publish / Close]                  │
└─────────────────────────────────────────────────────┘
```

- `AssignmentStatusBadge`: draft (gray) · published (blue) · closed (amber) · archived (red)
- `DeadlineCountdown`: dynamic — *"3 days left"* / *"Overdue"* / *"Closed"*
- Submission progress bar: visible to staff/coordinator only
- Student view: shows own submission status chip instead of class progress

**Empty state (staff):** *"No assignments yet. Create the first one."*  
**Empty state (student):** *"No published assignments in this classroom yet."*

---

### 11.2 Create / Edit Assignment Page

**Route:** `/classrooms/:id/assignments/new` · `/classrooms/:id/assignments/:aid/edit`  
**API:** `POST /classrooms/:classroomId/assignments` · `PATCH /assignments/:id`

**Layout:** Two-column split on desktop (form left, rubric builder right). Single-column on mobile with tabs.

**Form Sections:**

#### Section 1 — Assignment Details

| Field | Type | Notes |
|---|---|---|
| Title | text input | max 500 chars; required |
| Description | rich textarea | **min 10 chars** (backend Zod: `min(10)`); sent verbatim to Gemini. Helper: *"Be specific — this guides the AI evaluation."* Char counter shown. |
| Total Marks | number input | 1–10,000; integer |
| Deadline | datetime picker | Must be a future UTC datetime (ISO 8601 with offset) |
| Allow Resubmission | toggle | Default `true` |

#### Section 2 — AI Scoring Weights

`WeightSliders` component — three linked sliders that always sum to 100:

```
Content Relevance  ████████████████░░░░  50%
Factual Accuracy   ████████████░░░░░░░░  30%
Visual Relevance   ████████░░░░░░░░░░░░  20%
                   ──────────────────── 100%
```

- Adjusting one slider proportionally redistributes the remaining budget across the others.
- Validation: must sum to exactly 100 before submission.

#### Section 3 — Rubric Builder

`RubricBuilder` component — draggable list of criteria. See [Section 11.4](#114-rubric-manager).

**Submit Behaviour:**
- `POST /classrooms/:classroomId/assignments` with inline rubric (atomic transaction on backend).
- On `201`: redirect to assignment detail with toast — *"Assignment saved as draft."*
- On `422`: highlight invalid fields; rubric weight errors highlighted in rubric section.

**Edit Behaviour:**
- Only editable while `status = 'draft'`. If published, show read-only view with notice: *"This assignment has been published. Most fields are locked."*
- Deadline extension (`PATCH /assignments/:id/deadline`) remains available while `published` or `closed` via a dedicated **Extend Deadline** dialog. Request body: `{ deadline: "2026-06-01T23:59:00Z" }`. The backend snapshot of `original_deadline` is immutable; only the live `deadline` field is updated. The new deadline must be ≥ the original (enforced server-side by constraint `chk_original_deadline_not_after_current`).

---

### 11.3 Assignment Detail Page

**Route:** `/classrooms/:id/assignments/:aid`  
**API:** `GET /assignments/:id`

**Layout:** Hero header + tabbed content.

**Hero Header:**
```
Unit 3: Climate Change Presentation           [StatusBadge]
──────────────────────────────────────────────────────────
Deadline: May 15, 2026 at 11:59 PM  ·  100 marks

[Publish]  [Edit]  [···]                    (staff actions)
```

**Staff View — Tabs:**

| Tab | Content |
|---|---|
| Overview | Description, weight breakdown, submission stats |
| Rubric | Read-only rubric criteria list |
| Attachments | Attachments panel (upload/download) |
| Submissions | *(Domain 4 — placeholder)* |

**Student View — Tabs:**

| Tab | Content |
|---|---|
| Brief | Assignment description + rubric (read-only, for reference) |
| Attachments | Download-only view of teacher-uploaded files |
| My Submission | *(Domain 4 — placeholder)* |

**Status Transition Actions (staff):**

| Current | Actions Available |
|---|---|
| `draft` | Publish |
| `published` | Close · Unpublish (only if `submissionStats.total === 0`) · Extend Deadline |
| `closed` | Archive |
| `archived` | — |

> **Backend alignment:** The backend service layer enforces `published → draft` only when no submissions exist (§10.1). The frontend guards the **Unpublish** button by checking `assignment.submissionStats.total === 0` from the detail response. If the API returns a `409 Conflict` (race condition where a submission was created between the check and the PATCH), display: *"Cannot unpublish — a student has already submitted."*

All status transitions use `PATCH /assignments/:id/status` with body `{ status: string }`. Irreversible transitions (Close, Archive) are wrapped in `ConfirmDialog`.

**Submission Stats Panel (staff only):**
```
Total Students: 28
Submitted:       20  ████████████████░░░░  71%
Evaluated:       18  ██████████████░░░░░░  64%
Not Submitted:    8  
```

---

### 11.4 Rubric Manager

**Component:** `RubricBuilder`  
**API:** `GET /assignments/:id/rubric` · `POST` · `PATCH` · `DELETE` · `PUT /assignments/:id/rubric`

**Behaviour:**
- Displayed inside the Create/Edit Assignment form.
- Editable only when assignment is `draft`.
- Each criterion is a `RubricCriterionRow`:
  ```
  ⋮⋮  [Criterion Name ___________]  [Description ___________________]  [Weight %: 40]  [🗑]
  ```
- Drag-to-reorder via drag handle (updates `sort_order`).
- Weight inputs live-validate that sum = 100 (shown in a sticky footer bar within the builder).
- **+ Add Criterion** button appends a new blank row. Maximum **10 criteria** enforced client-side (backend Zod: `max(10)`). Button disabled when limit is reached.
- Minimum **1 criterion** required before publishing. The Publish action is disabled and shows a tooltip if rubric is empty.
- **Replace All** action uses `PUT /assignments/:id/rubric` for bulk atomic replace. The backend deferred constraint fires at commit — if weights ≠ 100, the entire transaction rolls back and the API returns `422`.
- On publish attempt with weight sum ≠ 100: scroll to rubric, highlight affected rows in red.

---

### 11.5 Attachments Panel

**Component:** `AttachmentsPanel`  
**API:** `GET /assignments/:id/attachments` · `POST .../upload-url` · `POST .../confirm` · `GET .../download-url` · `DELETE .../attachments/:attachmentId`

**Layout:** Compact list with upload zone above.

**Upload Flow:**
1. User drags or selects file → client validates file size and MIME type before making any API call.
2. `POST /assignments/:id/attachments/upload-url` with body `{ fileName, mimeType, fileSizeBytes }` → backend returns `{ attachmentId, uploadUrl, storageKey, expiresIn: 7200 }`.
3. Browser PUTs the file **directly to S3** using the pre-signed `uploadUrl` (progress bar shown via XHR `onprogress`; does NOT go through the API server).
4. `POST /assignments/:id/attachments/:attachmentId/confirm` → backend records `file_size_bytes` and `mime_type`, returns the completed `Attachment` object.

**Attachment List Item:**
```
📄  assignment-brief.pdf          2.1 MB  · Uploaded by Mr. Kumar  [↓ Download]  [🗑]
📹  example-presentation.mp4     45.3 MB  · Uploaded by Ms. Priya  [↓ Download]  [🗑]
```

- Download: calls `GET .../download-url` for a 15-minute pre-signed GET URL, then triggers browser download.
- Delete: `ConfirmDialog` → `DELETE` request (staff/coordinator only).

---

## 12. Shared UI System

### 12.1 Layout & Navigation

**AppShell** (`components/layout/AppShell.tsx`):
```
┌─────────────────────────────────────────────────────────────────┐
│  Sidebar (240px)        │  Topbar (64px)                        │
│  ─────────────────      │  ─────────────────────────────────    │
│  Logo                   │  Breadcrumb            User Menu ▾    │
│  ─────────────────      ├──────────────────────────────────────-┤
│  Navigation links       │                                        │
│  (role-filtered)        │  <page content>                        │
│                         │                                        │
│  ─────────────────      │                                        │
│  User card (bottom)     │                                        │
└─────────────────────────────────────────────────────────────────┘
```

**Sidebar Navigation Links (role-filtered):**

| Link | Icon | Roles |
|---|---|---|
| Dashboard | LayoutDashboard | all |
| Institutions | Building2 | super_admin |
| Users | Users | admin, super_admin |
| Classrooms | BookOpen | all |
| Profile | UserCircle | all |

**Topbar:** Shows breadcrumb trail (e.g. *Classrooms › Class 10-A › Assignments*) + user avatar + dropdown (Profile · Sign Out · Sign Out All Devices).

**Mobile:** Sidebar collapses to icon-only rail. Hamburger opens full drawer overlay.

---

### 12.2 Design Tokens

```typescript
// tailwind.config.ts  — custom design tokens
export default {
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eff6ff',
          500: '#3b82f6',   // Primary blue
          600: '#2563eb',
          700: '#1d4ed8',
          900: '#1e3a8a',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted:   '#f8fafc',
          border:  '#e2e8f0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
      },
    },
  },
};
```

**Minimalist UI Principles:**
- White backgrounds; no heavy gradients.
- Single accent colour (`brand-500`) for primary actions only.
- 4px border-radius system — nothing rounded to a pill unless it's a badge.
- Generous whitespace: section padding `py-8 px-6`; card padding `p-6`.
- Typography scale: heading `text-2xl font-semibold`; body `text-sm text-slate-700`.

---

### 12.3 Shared Components

#### `PageHeader`
```tsx
<PageHeader
  title="Classrooms"
  description="Manage your teaching spaces"
  action={<Button>+ New Classroom</Button>}
/>
```

#### `RoleBoundary`
```tsx
// Renders children only if the current user's role is in `allowedRoles`
<RoleBoundary allowedRoles={['staff', 'super_admin']}>
  <Button>Create Assignment</Button>
</RoleBoundary>
```

#### `ConfirmDialog`
```tsx
<ConfirmDialog
  trigger={<Button variant="destructive">Archive</Button>}
  title="Archive Classroom?"
  description="Students will lose access. Submissions are preserved."
  confirmLabel="Archive"
  onConfirm={() => archiveMutation.mutate(classroomId)}
/>
```

#### `EmptyState`
```tsx
<EmptyState
  icon={<BookOpen className="w-12 h-12 text-slate-300" />}
  title="No classrooms yet"
  description="Create your first classroom to get started."
  action={<Button>+ New Classroom</Button>}
/>
```

#### `DataTable`
Generic table with column definitions, optional row actions, and built-in loading/empty states. Built on top of `@tanstack/react-table`.

---

## 13. Form Validation Strategy

All forms use **React Hook Form** with the **Zod resolver** (`@hookform/resolvers/zod`). The same Zod schemas defined in `src/lib/schemas/` are used for both client-side validation and TypeScript type inference.

```typescript
// Pattern used across all forms
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createClassroomSchema } from '@/lib/schemas/classroom.schema';

type FormValues = z.infer<typeof createClassroomSchema>;

function CreateClassroomForm() {
  const form = useForm<FormValues>({
    resolver: zodResolver(createClassroomSchema),
    defaultValues: { name: '', subjectCode: '', description: '' },
  });

  const mutation = useMutation({
    mutationFn: classroomsApi.create,
    onSuccess: (classroom) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.classrooms.all });
      router.push(`/classrooms/${classroom.id}`);
      toast.success('Classroom created');
    },
    onError: (err) => handleApiError(err, form.setError),  // maps backend field errors
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(mutation.mutate)}>
        <FormField name="name" control={form.control} render={({ field }) => (
          <FormItem>
            <FormLabel>Classroom Name</FormLabel>
            <FormControl><Input {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        {/* ... */}
        <Button type="submit" loading={mutation.isPending}>Create Classroom</Button>
      </form>
    </Form>
  );
}
```

**Backend error mapping:**
```typescript
// src/lib/utils/handleApiError.ts
export function handleApiError(
  error: unknown,
  setError: UseFormSetError<any>
) {
  if (axios.isAxiosError(error) && error.response?.data?.error?.details) {
    const details = error.response.data.error.details as Array<{ field: string; message: string }>;
    details.forEach(({ field, message }) => setError(field as any, { message }));
  } else {
    toast.error(extractErrorMessage(error));
  }
}
```

---

## 14. Error Handling

### API Error → UI Mapping

| HTTP Status | Error Code | UI Treatment |
|---|---|---|
| 400 | `BAD_REQUEST` | Toast: *"Invalid request."* + field errors if available |
| 401 | `UNAUTHORIZED` | Silent refresh-and-retry. If refresh fails → redirect `/login` |
| 403 | `FORBIDDEN` | Toast: *"You don't have permission to do that."* |
| 404 | `NOT_FOUND` | Dedicated 404 page or inline *"Not found"* state |
| 409 | `CONFLICT` | Toast: *"This already exists."* or inline field error |
| 422 | `VALIDATION_ERROR` | Map `details[]` to form field errors via `setError()` |
| 429 | `RATE_LIMIT_EXCEEDED` | Toast with countdown: *"Too many requests. Try again in X seconds."* |
| 500 | `INTERNAL_SERVER_ERROR` | Toast: *"Something went wrong. Please try again."* + Sentry capture |

### Global Error Boundary

```tsx
// src/components/shared/ErrorBoundary.tsx
// Catches React render errors; shows friendly fallback
<ErrorBoundary
  fallback={
    <div className="flex flex-col items-center justify-center h-64 text-slate-500">
      <AlertTriangle className="w-10 h-10 mb-3" />
      <p className="text-sm">Something went wrong. <button onClick={() => location.reload()}>Reload</button></p>
    </div>
  }
>
  {children}
</ErrorBoundary>
```

---

## 15. Loading & Skeleton States

Every data-dependent component has a skeleton equivalent to prevent layout shift.

```tsx
// Classroom card skeleton
function ClassroomCardSkeleton() {
  return (
    <div className="rounded-lg border border-surface-border p-6 space-y-3">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}

// Usage in list page
const { data, isLoading } = useQuery(/* ... */);

if (isLoading) {
  return <div className="grid grid-cols-3 gap-4">
    {Array.from({ length: 6 }).map((_, i) => <ClassroomCardSkeleton key={i} />)}
  </div>;
}
```

**Rules:**
- Never show a full-page spinner. Use inline skeletons that match the shape of the loaded content.
- Mutation loading states use a small spinner inside the action button, not a page overlay.
- `Suspense` boundaries wrap each tab panel in the detail pages to allow parallel loading.

---

## 16. Role-Based UI Rendering

The `RoleBoundary` component and `roleHelpers` utility enforce role-based UI:

```typescript
// src/lib/utils/roleHelpers.ts
type Role = 'super_admin' | 'admin' | 'staff' | 'student';

// NOTE: 'staff' as a system role covers both coordinators and teachers.
// Fine-grained coordinator-vs-teacher distinction is enforced server-side.
// Backend permission table (§9.1): teachers CAN remove students; only coordinators
// can remove other teachers. The frontend uses 'staff' for both since the API 403s
// any action the calling user is not permitted to perform.
export function can(userRole: Role, action: string): boolean {
  const permissions: Record<string, Role[]> = {
    'classroom:create':          ['staff', 'super_admin'],
    'classroom:archive':         ['staff', 'super_admin'],     // coordinator only — server-enforced
    'classroom:reset-join-code': ['staff', 'super_admin'],     // coordinator only — server-enforced
    'classroom:join':            ['student'],
    'classroom:view':            ['staff', 'admin', 'student', 'super_admin'],
    'member:add-teacher':        ['staff', 'super_admin'],     // coordinator only — server-enforced
    'member:remove-teacher':     ['staff', 'super_admin'],     // coordinator only — server-enforced
    'member:remove-student':     ['staff', 'super_admin'],     // coordinator + teacher — server-enforced
    'invitation:send':           ['staff', 'super_admin'],
    'assignment:create':         ['staff', 'super_admin'],
    'assignment:publish':        ['staff', 'super_admin'],
    'assignment:delete':         ['staff', 'super_admin'],     // coordinator only — server-enforced
    'institution:manage':        ['super_admin'],
    'user:manage':               ['admin', 'super_admin'],
  };
  return permissions[action]?.includes(userRole) ?? false;
}
```

```tsx
// Usage in page components
const { user } = useAuthStore();

{can(user.role, 'assignment:create') && (
  <Button onClick={() => router.push(`/classrooms/${id}/assignments/new`)}>
    + New Assignment
  </Button>
)}
```

**Principle:** Never show an action the user cannot perform. If they somehow navigate to a forbidden route, the API will return 403, which is handled by the error interceptor. But we prevent this from happening in the UI.

---

## 17. Testing Strategy

### Test Structure

```
tests/
├── unit/
│   ├── utils/
│   │   ├── roleHelpers.test.ts          # can() permission logic
│   │   ├── handleApiError.test.ts
│   │   └── formatDate.test.ts
│   ├── schemas/
│   │   ├── auth.schema.test.ts
│   │   ├── classroom.schema.test.ts
│   │   └── assignment.schema.test.ts
│   └── stores/
│       └── auth.store.test.ts
│
├── integration/
│   ├── components/
│   │   ├── LoginForm.test.tsx           # React Testing Library
│   │   ├── RegisterForm.test.tsx
│   │   ├── ClassroomForm.test.tsx
│   │   ├── RubricBuilder.test.tsx
│   │   └── InviteStudentsDialog.test.tsx
│   └── hooks/
│       ├── useClassrooms.test.ts
│       └── useAssignments.test.ts
│
└── e2e/                                 # Playwright
    ├── auth.spec.ts
    ├── classrooms.spec.ts
    ├── invitations.spec.ts
    └── assignments.spec.ts
```

### Key Test Cases

| Area | Test Case |
|---|---|
| Auth | Login form shows error on 401 |
| Auth | Login shows 429 countdown on rate limit |
| Auth | Register page shows invalid token error |
| Auth | Session is restored on refresh via cookie |
| Auth | Logout clears in-memory token |
| Role | `RoleBoundary` hides elements for unauthorised roles |
| Classrooms | Create form validates required fields before submission |
| Classrooms | Join code input auto-uppercases input |
| Assignments | Weight sliders prevent submission when sum ≠ 100 |
| Assignments | Rubric shows read-only when assignment is published |
| Attachments | File upload flow calls upload-url then confirm in order |
| Pagination | Pagination controls correctly update offset query param |

### Vitest Config

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    globals: true,
    coverage: { reporter: ['text', 'lcov'], threshold: { lines: 80 } },
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
```

### Playwright E2E Config

```typescript
// playwright.config.ts
export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3001',
    reuseExistingServer: !process.env.CI,
  },
});
```

---

## 18. Deployment & CI/CD

### Environment Tiers

| Env | API URL | Notes |
|---|---|---|
| `development` | `http://localhost:3000/api/v1` | Local backend via docker-compose |
| `staging` | `https://api-staging.videoeval.com/api/v1` | Mirrors production |
| `production` | `https://api.videoeval.com/api/v1` | Vercel / ECS deployment |

### Next.js Configuration

```typescript
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',           // Docker-friendly standalone output
  experimental: {
    typedRoutes: true,            // Compile-time route type checking
  },
  images: {
    domains: ['videoeval-media.s3.ap-south-1.amazonaws.com'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
```

### Dockerfile

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3001
CMD ["node", "server.js"]
```

### Docker Compose (Development)

```yaml
# docker-compose.yml (development — add to backend's docker-compose or run separately)
services:
  web:
    build: .
    ports: ["3001:3001"]
    environment:
      - NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
      - NEXT_PUBLIC_ENABLE_GOOGLE_AUTH=true
    volumes:
      - ./src:/app/src    # Hot reload
    depends_on:
      - api               # Reference to backend service
```

### CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: Frontend CI

on: [push, pull_request]

jobs:
  lint-type-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm run test:coverage

  e2e:
    runs-on: ubuntu-latest
    needs: lint-type-test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run build
      - run: npm run test:e2e
        env:
          NEXT_PUBLIC_API_BASE_URL: http://localhost:3000/api/v1

  deploy-staging:
    needs: e2e
    if: github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to staging
        run: echo "Deploy to staging environment"
        # Add Vercel / ECS deployment step here
```

---

## 19. Appendix — API Endpoint Map

### Backend–Frontend Alignment Notes

The following table summarises every intentional or implementation-dependent alignment decision between `VideoEval_Backend_TechSpec.md` v1.1 and this document. Both teams should review before implementation begins.

| # | Topic | Backend Spec | Frontend Handling |
|---|---|---|---|
| 1 | Auth response `user` shape | Login shows `{ id, email, role, institutionId }`; register shows `{ id, email, fullName, role }` — truncated in spec | Frontend expects full `{ id, email, fullName, role, institutionId }` from all auth endpoints |
| 2 | Refresh response | "New `accessToken` in body" only | Frontend requires `{ user, accessToken }` — backend must also return `user` for session restoration |
| 3 | `GET /auth/google` payload | Validates Google ID token | Frontend sends `{ idToken: string }` from GSI library |
| 4 | `GET /invitations/validate` response | "For registration page UI" — shape not documented | Frontend assumes `{ email, classroomName, institutionName }` — confirm with backend team |
| 5 | `GET /classrooms` student access | Auth: `staff, admin, super_admin` | Frontend routes students here too; backend query pattern implies student support — clarify |
| 6 | `POST /classrooms/:id/teachers` body | "Add teacher member (by user ID)" | Body: `{ userId: string }` |
| 7 | `PATCH /assignments/:id/deadline` body | Endpoint listed, body undocumented | Body: `{ deadline: string }` (ISO 8601 with timezone offset) |
| 8 | Axios 401 retry loop | Cookie path: `/api/v1/auth` | Interceptor guards: `!isRefreshEndpoint` prevents infinite loop on refresh failure |
| 9 | Forgot password rate limit | 5 req / 10 min per email | Frontend 429 message specifies 10-minute window; distinct from login lockout (15 min) |
| 10 | `published → draft` guard | "draft only if no submissions yet" | Frontend checks `submissionStats.total === 0` before showing Unpublish action |

---

Complete map of all backend API endpoints consumed by the frontend (Domains 1–3):

### Domain 1 — Auth & Identity

| Method | Path | Frontend Usage |
|---|---|---|
| `POST` | `/auth/login` | `LoginForm` → redirect `/dashboard` |
| `POST` | `/auth/register` | `RegisterForm` (invitation token) |
| `POST` | `/auth/refresh` | `SessionProvider` on mount; Axios 401 interceptor |
| `POST` | `/auth/logout` | User menu → Sign Out |
| `POST` | `/auth/logout-all` | User menu → Sign Out All Devices |
| `POST` | `/auth/forgot-password` | `ForgotPasswordForm` |
| `POST` | `/auth/reset-password` | `ResetPasswordForm` |
| `POST` | `/auth/google` | `GoogleOAuthButton` — body: `{ idToken: string }` (ID token from GSI) |
| `GET` | `/institutions` | Institutions list page |
| `POST` | `/institutions` | Create institution form |
| `GET` | `/institutions/:id` | Institution detail page |
| `PATCH` | `/institutions/:id` | Edit institution form |
| `DELETE` | `/institutions/:id` | Deactivate institution |
| `GET` | `/users/me` | `useCurrentUser` hook; profile page |
| `PATCH` | `/users/me` | Profile settings form |
| `GET` | `/institutions/:iId/users` | Users list page |
| `POST` | `/institutions/:iId/users` | Create user form |
| `GET` | `/users/:id` | User detail page |
| `PATCH` | `/users/:id` | Edit user form; status toggle |
| `DELETE` | `/users/:id` | Delete user (soft) |

### Domain 2 — Classrooms & Enrollment

| Method | Path | Frontend Usage |
|---|---|---|
| `GET` | `/classrooms` | Classrooms list page |
| `POST` | `/classrooms` | Create classroom form |
| `GET` | `/classrooms/:id` | Classroom detail page |
| `PATCH` | `/classrooms/:id` | Edit classroom form |
| `PATCH` | `/classrooms/:id/status` | Status transition buttons |
| `POST` | `/classrooms/:id/join-code/reset` | Reset join code button |
| `POST` | `/classrooms/join` | Join classroom form (student) |
| `DELETE` | `/classrooms/:id` | Delete classroom |
| `GET` | `/classrooms/:id/members` | Members page — returns `{ coordinator, teachers[], students[] }` |
| `GET` | `/institutions/:iId/users?role=staff` | AddTeacherDialog — search staff to add as teacher |
| `POST` | `/classrooms/:id/teachers` | AddTeacherDialog confirm — body: `{ userId: string }` |
| `DELETE` | `/classrooms/:id/teachers/:uid` | Remove teacher button |
| `DELETE` | `/classrooms/:id/students/:uid` | Remove student button |
| `POST` | `/classrooms/:id/invitations` | Send invitations form |
| `GET` | `/classrooms/:id/invitations` | Invitations list page |
| `DELETE` | `/invitations/:id` | Revoke invitation button |
| `GET` | `/invitations/validate` | Register page — token validation on mount |

### Domain 3 — Assignments

| Method | Path | Frontend Usage |
|---|---|---|
| `GET` | `/classrooms/:cId/assignments` | Assignments list page |
| `POST` | `/classrooms/:cId/assignments` | Create assignment form |
| `GET` | `/assignments/:id` | Assignment detail page |
| `PATCH` | `/assignments/:id` | Edit assignment form |
| `PATCH` | `/assignments/:id/status` | Publish / Close / Archive buttons |
| `PATCH` | `/assignments/:id/deadline` | Extend Deadline dialog — body: `{ deadline: string }` (ISO 8601 with offset) |
| `DELETE` | `/assignments/:id` | Delete assignment |
| `GET` | `/assignments/:id/rubric` | Rubric manager (view) |
| `POST` | `/assignments/:id/rubric` | Add criterion |
| `PATCH` | `/assignments/:id/rubric/:cId` | Update criterion |
| `DELETE` | `/assignments/:id/rubric/:cId` | Delete criterion |
| `PUT` | `/assignments/:id/rubric` | Replace full rubric (atomic) |
| `GET` | `/assignments/:id/attachments` | Attachments panel |
| `POST` | `/assignments/:id/attachments/upload-url` | File upload (step 1) |
| `POST` | `/assignments/:id/attachments/:aId/confirm` | File upload (step 3) |
| `GET` | `/assignments/:id/attachments/:aId/download-url` | Download file |
| `DELETE` | `/assignments/:id/attachments/:aId` | Delete attachment |

---

*End of VideoEval Frontend Technical Specification — Domains 1–3*  
*For Domains 4–7 (Submissions, AI Evaluation Pipeline, Grading), refer to subsequent specification documents.*
