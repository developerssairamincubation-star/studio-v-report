# VideoEval — Frontend Developer Guide
### Domains 4 & 5 · Video Submissions · AI Evaluation · Grading · Notifications

> **Version:** 1.0  
> **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · React Query · Zustand  
> **Prerequisite:** `VideoEval_Frontend_TechSpec.md` v1.0 (Domains 1–3) — all patterns, conventions, and shared components established there apply here.  
> **Backend Spec:** `VideoEval_Backend_Dev_Domains4-5.md` v1.0  
> **Scope:** Domain 4 (Video Submissions) · Domain 5 (AI Evaluation + Grading + Notifications)  
> **Last Updated:** May 2026

---

## Table of Contents

1. [Overview](#1-overview)
2. [New Environment Variables](#2-new-environment-variables)
3. [New Route Architecture](#3-new-route-architecture)
4. [New Types](#4-new-types)
5. [New API Client Layer](#5-new-api-client-layer)
6. [New React Query Hooks](#6-new-react-query-hooks)
7. [Query Key Extensions](#7-query-key-extensions)
8. [New Zustand Store — Notifications](#8-new-zustand-store--notifications)
9. [Domain 4 — Video Submissions: Pages & Components](#9-domain-4--video-submissions-pages--components)
   - 9.1 [My Submission Tab (Student — Assignment Detail)](#91-my-submission-tab-student--assignment-detail)
   - 9.2 [VideoUploader Component](#92-videouploader-component)
   - 9.3 [SubmissionStatusTracker Component](#93-submissionstatustracker-component)
   - 9.4 [Submissions List Tab (Teacher — Assignment Detail)](#94-submissions-list-tab-teacher--assignment-detail)
   - 9.5 [Submission Detail Page](#95-submission-detail-page)
10. [Domain 5A — AI Evaluation: Pages & Components](#10-domain-5a--ai-evaluation-pages--components)
    - 10.1 [EvaluationPanel Component](#101-evaluationpanel-component)
    - 10.2 [TranscriptViewer Component](#102-transcriptviewer-component)
    - 10.3 [RubricScoreTable Component](#103-rubricscoretable-component)
11. [Domain 5B — Grading: Pages & Components](#11-domain-5b--grading-pages--components)
    - 11.1 [GradeForm Component (Teacher)](#111-gradeform-component-teacher)
    - 11.2 [StudentResultsPanel Component](#112-studentresultspanel-component)
    - 11.3 [Classroom Grades Page](#113-classroom-grades-page)
12. [Domain 5C — Notifications: Pages & Components](#12-domain-5c--notifications-pages--components)
    - 12.1 [NotificationBell (Topbar)](#121-notificationbell-topbar)
    - 12.2 [Notifications Page](#122-notifications-page)
13. [Updated Assignment Detail Page (All Tabs Together)](#13-updated-assignment-detail-page-all-tabs-together)
14. [Updated Sidebar Navigation](#14-updated-sidebar-navigation)
15. [Role-Based UI Rules (Domains 4–5)](#15-role-based-ui-rules-domains-45)
16. [Testing Strategy](#16-testing-strategy)
17. [Appendix — API Endpoint Map (Frontend Consumption)](#17-appendix--api-endpoint-map-frontend-consumption)

---

## 1. Overview

Domains 4 and 5 add the student-facing submission flow, the teacher-facing review and grading interface, and the notification system. These integrate directly into the **existing assignment detail page** (via new tabs) and add new standalone pages and components.

**What changes in existing files:**
- `src/app/(app)/classrooms/[id]/assignments/[assignmentId]/page.tsx` — gains "Submissions" (teacher) and "My Submission" (student) tabs
- `src/components/layout/Topbar.tsx` — gains `NotificationBell`
- `src/lib/utils/roleHelpers.ts` — new permission rules for submission/grading actions
- `src/lib/utils/queryKeys.ts` — new query key families

**What is new (files to create):**

```
src/
├── app/(app)/
│   ├── classrooms/[id]/assignments/[assignmentId]/
│   │   └── submissions/[submissionId]/page.tsx   # Submission detail + evaluation + grading
│   ├── classrooms/[id]/grades/page.tsx            # Classroom grades overview
│   └── notifications/page.tsx                     # All notifications list
│
├── components/
│   ├── submissions/
│   │   ├── VideoUploader.tsx
│   │   ├── SubmissionStatusTracker.tsx
│   │   ├── SubmissionsTable.tsx
│   │   └── SubmissionStatusBadge.tsx
│   ├── evaluations/
│   │   ├── EvaluationPanel.tsx
│   │   ├── TranscriptViewer.tsx
│   │   └── RubricScoreTable.tsx
│   ├── grades/
│   │   ├── GradeForm.tsx
│   │   ├── StudentResultsPanel.tsx
│   │   └── ClassroomGradesTable.tsx
│   └── notifications/
│       ├── NotificationBell.tsx
│       ├── NotificationItem.tsx
│       └── NotificationsPage.tsx
│
├── lib/
│   ├── api/
│   │   ├── submissions.api.ts
│   │   ├── evaluations.api.ts
│   │   ├── grades.api.ts
│   │   └── notifications.api.ts
│   ├── hooks/
│   │   ├── useSubmissions.ts
│   │   ├── useEvaluation.ts
│   │   ├── useGrades.ts
│   │   └── useNotifications.ts
│   ├── schemas/
│   │   ├── submission.schema.ts
│   │   └── grade.schema.ts
│   ├── stores/
│   │   └── notifications.store.ts
│   └── types/
│       ├── submission.types.ts
│       ├── evaluation.types.ts
│       ├── grade.types.ts
│       └── notification.types.ts
```

---

## 2. New Environment Variables

No new `NEXT_PUBLIC_` variables are required. All AI processing happens backend-side. If you add real-time notifications via WebSocket in the future, add `NEXT_PUBLIC_WS_URL` at that point.

---

## 3. New Route Architecture

Additions to the existing route map (Domain 1–3 routes remain unchanged):

```
(app group) — AppShell with sidebar + topbar

├── /classrooms/:id/assignments/:aid         ← EXISTING — gains new tabs below
│   └── Tab: "Submissions"  (staff)          ← new tab (teacher sees all student submissions)
│   └── Tab: "My Submission" (student)       ← new tab (student uploads + tracks status)
│   └── Tab: "My Result"    (student)        ← new tab (visible after graded)
│
├── /classrooms/:id/assignments/:aid/submissions/:sid   NEW
│   └── Submission detail: video + transcript + AI evaluation + grade form
│
├── /classrooms/:id/grades               NEW — staff, admin, super_admin
│   └── Classroom-wide grade overview table
│
└── /notifications                       NEW — all roles
    └── Full notification history + mark-all-read
```

---

## 4. New Types

### `src/lib/types/submission.types.ts`

```typescript
export type SubmissionStatus =
  | 'pending' | 'queued' | 'transcribing' | 'analyzing'
  | 'scoring' | 'evaluated' | 'graded' | 'failed';

export interface Submission {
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
  submittedAt: string;
  evaluatedAt: string | null;
  gradedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined
  studentName?: string;
  studentEmail?: string;
}

export interface UploadUrlResponse {
  submissionId: string;
  uploadUrl: string;
  s3Key: string;
  expiresIn: number;
}
```

### `src/lib/types/evaluation.types.ts`

```typescript
export interface CriterionScore {
  criterionId: string;
  name: string;
  weight: number;
  score: number;
  feedback: string;
}

export interface Evaluation {
  id: string;
  submissionId: string;
  transcript: string | null;
  contentRelevanceScore: string;
  factualAccuracyScore: string;
  visualRelevanceScore: string;
  compositeScore: string;
  finalMarks: string;
  rubricBreakdown: CriterionScore[];
  aiFeedback: string | null;
  modelUsed: string | null;
  evaluatedAt: string;
  createdAt: string;
}
```

### `src/lib/types/grade.types.ts`

```typescript
export interface Grade {
  id: string;
  submissionId: string;
  teacherId: string;
  finalMarks: string;
  teacherNotes: string | null;
  overrideReason: string | null;
  isAiApproved: boolean;
  exportForTraining: boolean;
  gradedAt: string;
  createdAt: string;
  updatedAt: string;
  // Joined
  teacherName?: string;
}

export interface ClassroomGradeRow {
  submissionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  assignmentId: string;
  assignmentTitle: string;
  totalMarks: string;
  finalMarks: string | null;
  isAiApproved: boolean | null;
  gradedAt: string | null;
  aiScore: string | null;
}
```

### `src/lib/types/notification.types.ts`

```typescript
export type NotificationType =
  | 'submission_received'
  | 'evaluation_complete'
  | 'grade_published';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, string>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
```

---

## 5. New API Client Layer

### `src/lib/api/submissions.api.ts`

```typescript
import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '@/lib/types/api.types';
import type { Submission, UploadUrlResponse } from '@/lib/types/submission.types';

export const submissionsApi = {
  // Student: step 1 — get pre-signed upload URL + create submission record
  requestUploadUrl: (
    assignmentId: string,
    payload: { fileName: string; mimeType: string; fileSizeBytes: number },
  ) =>
    apiClient
      .post<ApiResponse<UploadUrlResponse>>(
        `/assignments/${assignmentId}/submissions/upload-url`,
        payload,
      )
      .then((r) => r.data.data),

  // Student: step 3 — confirm S3 upload complete, triggers evaluation
  confirmUpload: (assignmentId: string, submissionId: string) =>
    apiClient
      .post<ApiResponse<Submission>>(
        `/assignments/${assignmentId}/submissions/${submissionId}/confirm`,
      )
      .then((r) => r.data.data),

  // Student: get own active submission for an assignment
  getMySubmission: (assignmentId: string) =>
    apiClient
      .get<ApiResponse<Submission | null>>(`/assignments/${assignmentId}/submissions/mine`)
      .then((r) => r.data.data),

  // Teacher: list all submissions for an assignment
  list: (
    assignmentId: string,
    params?: { limit?: number; offset?: number; status?: string },
  ) =>
    apiClient
      .get<PaginatedResponse<Submission>>(
        `/assignments/${assignmentId}/submissions`,
        { params },
      )
      .then((r) => r.data),

  // Any role: get submission detail
  getById: (submissionId: string) =>
    apiClient
      .get<ApiResponse<Submission>>(`/submissions/${submissionId}`)
      .then((r) => r.data.data),

  // Direct S3 PUT (browser → S3, no API server involvement)
  // progressCallback receives 0–100
  uploadToS3: (
    uploadUrl: string,
    file: File,
    onProgress?: (pct: number) => void,
  ): Promise<void> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      if (onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        };
      }
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`S3 upload failed: ${xhr.status}`)));
      xhr.onerror = () => reject(new Error('S3 upload network error'));
      xhr.send(file);
    }),
};
```

### `src/lib/api/evaluations.api.ts`

```typescript
import { apiClient } from './axios';
import type { ApiResponse } from '@/lib/types/api.types';
import type { Evaluation } from '@/lib/types/evaluation.types';
import type { Submission } from '@/lib/types/submission.types';

export const evaluationsApi = {
  getBySubmission: (submissionId: string) =>
    apiClient
      .get<ApiResponse<{ submission: Submission; evaluation: Evaluation }>>(
        `/submissions/${submissionId}/evaluation`,
      )
      .then((r) => r.data.data),
};
```

### `src/lib/api/grades.api.ts`

```typescript
import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '@/lib/types/api.types';
import type { Grade, ClassroomGradeRow } from '@/lib/types/grade.types';

export const gradesApi = {
  // Teacher: grade a submission (approve AI or override)
  create: (
    submissionId: string,
    payload: {
      isAiApproved: boolean;
      finalMarks: number;
      teacherNotes?: string;
      overrideReason?: string;
    },
  ) =>
    apiClient
      .post<ApiResponse<Grade>>(`/submissions/${submissionId}/grade`, payload)
      .then((r) => r.data.data),

  // Any role: get grade for a submission
  getBySubmission: (submissionId: string) =>
    apiClient
      .get<ApiResponse<Grade | null>>(`/submissions/${submissionId}/grade`)
      .then((r) => r.data.data),

  // Teacher: classroom-wide grades table
  listByClassroom: (classroomId: string, params?: { limit?: number; offset?: number }) =>
    apiClient
      .get<PaginatedResponse<ClassroomGradeRow>>(`/classrooms/${classroomId}/grades`, { params })
      .then((r) => r.data),
};
```

### `src/lib/api/notifications.api.ts`

```typescript
import { apiClient } from './axios';
import type { ApiResponse, PaginatedResponse } from '@/lib/types/api.types';
import type { Notification } from '@/lib/types/notification.types';

export const notificationsApi = {
  list: (params?: { limit?: number; offset?: number }) =>
    apiClient
      .get<PaginatedResponse<Notification> & { meta: { unreadCount: number } }>(
        '/notifications',
        { params },
      )
      .then((r) => r.data),

  markRead: (notificationId: string) =>
    apiClient
      .patch<ApiResponse<Notification>>(`/notifications/${notificationId}/read`)
      .then((r) => r.data.data),

  markAllRead: () =>
    apiClient
      .patch<ApiResponse<{ markedRead: number }>>('/notifications/read-all')
      .then((r) => r.data.data),
};
```

---

## 6. New React Query Hooks

### `src/lib/hooks/useSubmissions.ts`

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { submissionsApi } from '@/lib/api/submissions.api';
import { queryKeys } from '@/lib/utils/queryKeys';
import { useToastStore } from '@/lib/stores/toast.store';
import type { Submission } from '@/lib/types/submission.types';

// Student: own submission for an assignment
export function useMySubmission(assignmentId: string) {
  return useQuery({
    queryKey: queryKeys.submissions.mine(assignmentId),
    queryFn: () => submissionsApi.getMySubmission(assignmentId),
  });
}

// Teacher: all submissions for an assignment
export function useSubmissions(assignmentId: string, params?: { status?: string }) {
  return useQuery({
    queryKey: queryKeys.submissions.list(assignmentId, params),
    queryFn: () => submissionsApi.list(assignmentId, params),
  });
}

// Any role: single submission detail — polls every 10s while in-flight
export function useSubmissionDetail(submissionId: string | null, options?: { enabled?: boolean }) {
  const IN_FLIGHT_STATUSES: Submission['status'][] = [
    'pending', 'queued', 'transcribing', 'analyzing', 'scoring',
  ];
  return useQuery({
    queryKey: queryKeys.submissions.detail(submissionId!),
    queryFn: () => submissionsApi.getById(submissionId!),
    enabled: (options?.enabled ?? true) && !!submissionId,
    refetchInterval: (data) =>
      data && IN_FLIGHT_STATUSES.includes(data.status) ? 10_000 : false,
  });
}

// Student: full upload mutation (3 steps in sequence)
export function useVideoUpload(assignmentId: string) {
  const queryClient = useQueryClient();
  const toast = useToastStore();

  return useMutation({
    mutationFn: async ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress: (pct: number) => void;
    }) => {
      // Step 1: Request pre-signed URL
      const { submissionId, uploadUrl } = await submissionsApi.requestUploadUrl(assignmentId, {
        fileName: file.name,
        mimeType: file.type as 'video/mp4' | 'video/webm' | 'video/quicktime',
        fileSizeBytes: file.size,
      });

      // Step 2: PUT directly to S3
      await submissionsApi.uploadToS3(uploadUrl, file, onProgress);

      // Step 3: Confirm upload → triggers evaluation queue
      return submissionsApi.confirmUpload(assignmentId, submissionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.submissions.mine(assignmentId) });
      toast.success('Video submitted! AI evaluation is now queued.');
    },
    onError: () => {
      toast.error('Upload failed. Please try again.');
    },
  });
}
```

### `src/lib/hooks/useEvaluation.ts`

```typescript
import { useQuery } from '@tanstack/react-query';
import { evaluationsApi } from '@/lib/api/evaluations.api';
import { queryKeys } from '@/lib/utils/queryKeys';

export function useEvaluation(submissionId: string | null) {
  return useQuery({
    queryKey: queryKeys.evaluations.detail(submissionId!),
    queryFn: () => evaluationsApi.getBySubmission(submissionId!),
    enabled: !!submissionId,
    staleTime: 5 * 60 * 1000,   // evaluation results don't change; cache for 5 min
  });
}
```

### `src/lib/hooks/useGrades.ts`

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gradesApi } from '@/lib/api/grades.api';
import { queryKeys } from '@/lib/utils/queryKeys';
import { useToastStore } from '@/lib/stores/toast.store';
import { handleApiError } from '@/lib/utils/handleApiError';
import type { UseFormSetError } from 'react-hook-form';

export function useGrade(submissionId: string | null) {
  return useQuery({
    queryKey: queryKeys.grades.detail(submissionId!),
    queryFn: () => gradesApi.getBySubmission(submissionId!),
    enabled: !!submissionId,
  });
}

export function useClassroomGrades(classroomId: string) {
  return useQuery({
    queryKey: queryKeys.grades.list(classroomId),
    queryFn: () => gradesApi.listByClassroom(classroomId),
  });
}

export function useCreateGrade(submissionId: string, setError?: UseFormSetError<any>) {
  const queryClient = useQueryClient();
  const toast = useToastStore();

  return useMutation({
    mutationFn: (payload: {
      isAiApproved: boolean;
      finalMarks: number;
      teacherNotes?: string;
      overrideReason?: string;
    }) => gradesApi.create(submissionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.grades.detail(submissionId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.submissions.detail(submissionId) });
      toast.success('Grade published to student.');
    },
    onError: (err) => {
      if (setError) handleApiError(err, setError);
      else toast.error('Failed to save grade. Please try again.');
    },
  });
}
```

### `src/lib/hooks/useNotifications.ts`

```typescript
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api/notifications.api';
import { queryKeys } from '@/lib/utils/queryKeys';
import { useNotificationStore } from '@/lib/stores/notifications.store';

export function useNotifications(params?: { limit?: number; offset?: number }) {
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);

  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: async () => {
      const data = await notificationsApi.list(params);
      setUnreadCount(data.meta.unreadCount);
      return data;
    },
    refetchInterval: 30_000,   // poll every 30 seconds for new notifications
    staleTime: 15_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);

  return useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}
```

---

## 7. Query Key Extensions

Add to `src/lib/utils/queryKeys.ts`:

```typescript
// Append to existing queryKeys object:

submissions: {
  all: ['submissions'] as const,
  list: (assignmentId: string, params?: object) =>
    ['submissions', 'list', assignmentId, params] as const,
  detail: (id: string) => ['submissions', 'detail', id] as const,
  mine: (assignmentId: string) => ['submissions', 'mine', assignmentId] as const,
},
evaluations: {
  all: ['evaluations'] as const,
  detail: (submissionId: string) => ['evaluations', 'detail', submissionId] as const,
},
grades: {
  all: ['grades'] as const,
  list: (classroomId: string) => ['grades', 'list', classroomId] as const,
  detail: (submissionId: string) => ['grades', 'detail', submissionId] as const,
},
notifications: {
  all: ['notifications'] as const,
  list: (params?: object) => ['notifications', 'list', params] as const,
},
```

---

## 8. New Zustand Store — Notifications

```typescript
// src/lib/stores/notifications.store.ts
import { create } from 'zustand';

interface NotificationState {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  decrement: () => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  setUnreadCount: (count) => set({ unreadCount: count }),
  decrement: () => set((s) => ({ unreadCount: Math.max(0, s.unreadCount - 1) })),
  reset: () => set({ unreadCount: 0 }),
}));
```

---

## 9. Domain 4 — Video Submissions: Pages & Components

### 9.1 My Submission Tab (Student — Assignment Detail)

This tab is added to the existing **Assignment Detail Page** (`/classrooms/:id/assignments/:aid`) and is only visible to `student` role.

**Tab content logic:**
- If no submission exists → show `VideoUploader` with instructions
- If submission is in-flight → show `SubmissionStatusTracker`
- If submission is `evaluated` → show read-only submission info + link to results (if graded)
- If assignment `allowResubmission = true` and status is `evaluated`/`graded` → show "Re-submit" button

```tsx
// Conceptual structure of the "My Submission" tab panel:
// src/components/submissions/MySubmissionPanel.tsx

'use client';
import { useMySubmission } from '@/lib/hooks/useSubmissions';
import { VideoUploader } from './VideoUploader';
import { SubmissionStatusTracker } from './SubmissionStatusTracker';
import { StudentResultsPanel } from '@/components/grades/StudentResultsPanel';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

const IN_FLIGHT: SubmissionStatus[] = ['pending','queued','transcribing','analyzing','scoring'];
const DONE: SubmissionStatus[] = ['evaluated','graded'];

interface Props {
  assignmentId: string;
  allowResubmission: boolean;
}

export function MySubmissionPanel({ assignmentId, allowResubmission }: Props) {
  const { data: submission, isLoading } = useMySubmission(assignmentId);

  if (isLoading) return <LoadingSpinner />;

  if (!submission) {
    return <VideoUploader assignmentId={assignmentId} />;
  }

  if (IN_FLIGHT.includes(submission.status)) {
    return <SubmissionStatusTracker submissionId={submission.id} />;
  }

  if (submission.status === 'failed') {
    return (
      <div className="text-sm text-red-600 space-y-2">
        <p>Your submission encountered an error during processing.</p>
        {allowResubmission && <VideoUploader assignmentId={assignmentId} label="Re-submit Video" />}
      </div>
    );
  }

  // evaluated or graded
  return (
    <div className="space-y-6">
      <SubmissionStatusTracker submissionId={submission.id} />
      {submission.status === 'graded' && (
        <StudentResultsPanel submissionId={submission.id} />
      )}
      {allowResubmission && (
        <VideoUploader assignmentId={assignmentId} label="Re-submit Video" compact />
      )}
    </div>
  );
}
```

### 9.2 `VideoUploader` Component

```tsx
// src/components/submissions/VideoUploader.tsx
'use client';
import { useCallback, useRef, useState } from 'react';
import { Upload, Video, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useVideoUpload } from '@/lib/hooks/useSubmissions';
import { formatFileSize } from '@/lib/utils/formatFileSize';

const ALLOWED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_SIZE_MB = 500;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

interface Props {
  assignmentId: string;
  label?: string;
  compact?: boolean;
}

export function VideoUploader({ assignmentId, label = 'Upload Your Video', compact = false }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { mutate: upload, isPending } = useVideoUpload(assignmentId);

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Only MP4, WebM, and MOV files are accepted.';
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File must be smaller than ${MAX_SIZE_MB}MB.`;
    }
    return null;
  };

  const handleFileSelect = useCallback((file: File) => {
    const err = validateFile(file);
    if (err) { setFileError(err); setSelectedFile(null); return; }
    setFileError(null);
    setSelectedFile(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleSubmit = () => {
    if (!selectedFile) return;
    upload({ file: selectedFile, onProgress: setProgress });
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => inputRef.current?.click()}
        className="border-2 border-dashed border-surface-border rounded-lg p-10 text-center cursor-pointer hover:border-brand-500 hover:bg-brand-50 transition-colors"
      >
        <Video className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-700">
          {selectedFile ? selectedFile.name : 'Drag & drop your video here, or click to browse'}
        </p>
        {selectedFile && (
          <p className="text-xs text-slate-500 mt-1">{formatFileSize(selectedFile.size)}</p>
        )}
        <p className="text-xs text-slate-400 mt-2">MP4, WebM, MOV · Max {MAX_SIZE_MB}MB</p>
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
        />
      </div>

      {/* File error */}
      {fileError && <p className="text-sm text-red-600">{fileError}</p>}

      {/* Upload progress */}
      {isPending && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Uploading…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-2 bg-brand-500 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Submit button */}
      <Button
        onClick={handleSubmit}
        disabled={!selectedFile || isPending}
        className="w-full"
      >
        <Upload className="w-4 h-4 mr-2" />
        {isPending ? 'Uploading…' : label}
      </Button>
    </div>
  );
}
```

### 9.3 `SubmissionStatusTracker` Component

Shown while the submission is being processed. Polls automatically via React Query's `refetchInterval`.

```tsx
// src/components/submissions/SubmissionStatusTracker.tsx
'use client';
import { CheckCircle2, Circle, Clock, Loader2, XCircle } from 'lucide-react';
import { useSubmissionDetail } from '@/lib/hooks/useSubmissions';
import type { SubmissionStatus } from '@/lib/types/submission.types';

const STEPS: { status: SubmissionStatus; label: string }[] = [
  { status: 'queued',       label: 'Queued for AI evaluation' },
  { status: 'transcribing', label: 'Transcribing audio' },
  { status: 'analyzing',    label: 'Analysing video frames' },
  { status: 'scoring',      label: 'Scoring against rubric' },
  { status: 'evaluated',    label: 'Evaluation complete' },
];

const STATUS_ORDER: SubmissionStatus[] = [
  'pending','queued','transcribing','analyzing','scoring','evaluated','graded',
];

interface Props { submissionId: string }

export function SubmissionStatusTracker({ submissionId }: Props) {
  const { data: submission } = useSubmissionDetail(submissionId);

  if (!submission) return null;

  const currentIdx = STATUS_ORDER.indexOf(submission.status);
  const isFailed = submission.status === 'failed';

  return (
    <div className="rounded-lg border border-surface-border p-6 space-y-4">
      <p className="text-sm font-medium text-slate-700">Evaluation Progress</p>

      <ol className="space-y-3">
        {STEPS.map((step, i) => {
          const stepIdx = STATUS_ORDER.indexOf(step.status);
          const isComplete = !isFailed && currentIdx > stepIdx;
          const isActive   = !isFailed && currentIdx === stepIdx;
          const isPending  = !isFailed && currentIdx < stepIdx;

          return (
            <li key={step.status} className="flex items-center gap-3">
              {isComplete && <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />}
              {isActive   && <Loader2     className="w-5 h-5 text-brand-500 animate-spin shrink-0" />}
              {isPending   && <Circle     className="w-5 h-5 text-slate-300 shrink-0" />}
              {isFailed    && <XCircle    className="w-5 h-5 text-red-400 shrink-0" />}
              <span className={`text-sm ${isActive ? 'text-brand-700 font-medium' : isComplete ? 'text-slate-700' : 'text-slate-400'}`}>
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      {isFailed && (
        <p className="text-sm text-red-600 mt-2">
          Something went wrong during evaluation. Please contact your teacher.
        </p>
      )}

      {(submission.status === 'evaluated' || submission.status === 'graded') && (
        <p className="text-sm text-green-700 font-medium">✓ Evaluation complete — waiting for teacher review.</p>
      )}
    </div>
  );
}
```

### 9.4 Submissions List Tab (Teacher — Assignment Detail)

```tsx
// src/components/submissions/SubmissionsTable.tsx
'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSubmissions } from '@/lib/hooks/useSubmissions';
import { DataTable } from '@/components/shared/DataTable';
import { SubmissionStatusBadge } from './SubmissionStatusBadge';
import { formatDate } from '@/lib/utils/formatDate';
import { Button } from '@/components/ui/button';
import { Eye } from 'lucide-react';

export function SubmissionsTable({ assignmentId }: { assignmentId: string }) {
  const { id: classroomId } = useParams<{ id: string }>();
  const { data, isLoading } = useSubmissions(assignmentId);

  const submissions = data?.data ?? [];

  const columns = [
    { header: 'Student',    accessor: 'studentName' as const },
    { header: 'Email',      accessor: 'studentEmail' as const },
    { header: 'Status',     render: (row: any) => <SubmissionStatusBadge status={row.status} /> },
    {
      header: 'Submitted',
      render: (row: any) => formatDate(row.submittedAt),
    },
    {
      header: '',
      render: (row: any) => (
        <Link href={`/classrooms/${classroomId}/assignments/${assignmentId}/submissions/${row.id}`}>
          <Button variant="ghost" size="sm">
            <Eye className="w-4 h-4 mr-1" /> Review
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={submissions}
      isLoading={isLoading}
      emptyState={{ title: 'No submissions yet', description: 'Students have not submitted videos.' }}
    />
  );
}
```

```tsx
// src/components/submissions/SubmissionStatusBadge.tsx
import { Badge } from '@/components/ui/badge';
import type { SubmissionStatus } from '@/lib/types/submission.types';

const CONFIG: Record<SubmissionStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending:      { label: 'Pending',      variant: 'outline' },
  queued:       { label: 'Queued',       variant: 'secondary' },
  transcribing: { label: 'Transcribing', variant: 'secondary' },
  analyzing:    { label: 'Analyzing',    variant: 'secondary' },
  scoring:      { label: 'Scoring',      variant: 'secondary' },
  evaluated:    { label: 'Evaluated',    variant: 'default' },
  graded:       { label: 'Graded',       variant: 'default' },
  failed:       { label: 'Failed',       variant: 'destructive' },
};

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const { label, variant } = CONFIG[status] ?? CONFIG.pending;
  return <Badge variant={variant}>{label}</Badge>;
}
```

### 9.5 Submission Detail Page

**Route:** `/classrooms/:id/assignments/:aid/submissions/:sid`  
**Auth:** `staff, admin, super_admin`  
**File:** `src/app/(app)/classrooms/[id]/assignments/[assignmentId]/submissions/[submissionId]/page.tsx`

This is the **main teacher review page**. It combines:
- Submission metadata + status
- `TranscriptViewer` (collapsible)
- `EvaluationPanel` (AI scores + rubric breakdown)
- `GradeForm` (approve AI score or override)
- If already graded: shows the published grade

```tsx
// src/app/(app)/classrooms/[id]/assignments/[assignmentId]/submissions/[submissionId]/page.tsx
import { Suspense } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { SubmissionDetailContent } from '@/components/submissions/SubmissionDetailContent';

export default function SubmissionDetailPage({
  params,
}: {
  params: { id: string; assignmentId: string; submissionId: string };
}) {
  return (
    <div className="space-y-6 py-8 px-6">
      <Breadcrumb
        items={[
          { label: 'Classrooms', href: '/classrooms' },
          { label: 'Classroom', href: `/classrooms/${params.id}` },
          { label: 'Assignments', href: `/classrooms/${params.id}/assignments` },
          { label: 'Submission Review' },
        ]}
      />
      <PageHeader title="Submission Review" description="Review AI evaluation and grade this submission" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-slate-100" />}>
        <SubmissionDetailContent
          submissionId={params.submissionId}
          assignmentId={params.assignmentId}
          classroomId={params.id}
        />
      </Suspense>
    </div>
  );
}
```

`SubmissionDetailContent` is a client component that composes `TranscriptViewer`, `EvaluationPanel`, and `GradeForm` side by side:

```
┌────────────────────────────────────────────────────────────────┐
│  [Student Name]  ·  Unit 3: Climate Change  ·  [StatusBadge]  │
│  Submitted: May 5, 2026 at 10:23 AM                           │
├─────────────────────────────┬──────────────────────────────────┤
│  LEFT COLUMN (60%)          │  RIGHT COLUMN (40%)              │
│                             │                                  │
│  Transcript (collapsible)   │  AI Score Summary                │
│  ─────────────────────────  │  Content: 82/100                 │
│  "Good morning everyone..." │  Accuracy: 75/100                │
│                             │  Visual:  68/100                 │
│  Rubric Breakdown           │  ─────────────────               │
│  ─────────────────────────  │  Composite: 76.5/100             │
│  [table of criteria]        │  Final AI Marks: 76.5/100        │
│                             │                                  │
│                             │  Grade Form                      │
│                             │  ─────────────────               │
│                             │  [Approve AI Score]              │
│                             │  or                              │
│                             │  [Override + enter marks]        │
└─────────────────────────────┴──────────────────────────────────┘
```

---

## 10. Domain 5A — AI Evaluation: Pages & Components

### 10.1 `EvaluationPanel` Component

Displays the three AI dimension scores as a visual breakdown.

```tsx
// src/components/evaluations/EvaluationPanel.tsx
'use client';
import type { Evaluation } from '@/lib/types/evaluation.types';

interface Props {
  evaluation: Evaluation;
  totalMarks: number;
}

export function EvaluationPanel({ evaluation, totalMarks }: Props) {
  const scores = [
    { label: 'Content Relevance', value: Number(evaluation.contentRelevanceScore), color: 'bg-blue-500' },
    { label: 'Factual Accuracy',  value: Number(evaluation.factualAccuracyScore),  color: 'bg-emerald-500' },
    { label: 'Visual Relevance',  value: Number(evaluation.visualRelevanceScore),  color: 'bg-violet-500' },
  ];

  return (
    <div className="rounded-lg border border-surface-border p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">AI Evaluation</h3>
        <span className="text-xs text-slate-400">by {evaluation.modelUsed ?? 'AI'}</span>
      </div>

      {/* Three dimension scores */}
      <div className="space-y-3">
        {scores.map(({ label, value, color }) => (
          <div key={label}>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <span>{label}</span>
              <span className="font-medium">{value.toFixed(1)} / 100</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className={`h-2 ${color} rounded-full`} style={{ width: `${value}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Composite + marks */}
      <div className="border-t border-surface-border pt-4 space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">Composite Score</span>
          <span className="font-semibold">{Number(evaluation.compositeScore).toFixed(1)} / 100</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">AI Marks</span>
          <span className="font-bold text-brand-700">
            {Number(evaluation.finalMarks).toFixed(1)} / {totalMarks}
          </span>
        </div>
      </div>

      {/* Overall feedback */}
      {evaluation.aiFeedback && (
        <div className="bg-slate-50 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">AI Feedback</p>
          <p className="text-sm text-slate-700 leading-relaxed">{evaluation.aiFeedback}</p>
        </div>
      )}
    </div>
  );
}
```

### 10.2 `TranscriptViewer` Component

```tsx
// src/components/evaluations/TranscriptViewer.tsx
'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props { transcript: string | null }

export function TranscriptViewer({ transcript }: Props) {
  const [expanded, setExpanded] = useState(false);

  if (!transcript) {
    return (
      <div className="rounded-lg border border-surface-border p-4 text-sm text-slate-400">
        No transcript available.
      </div>
    );
  }

  const preview = transcript.slice(0, 300);
  const hasMore = transcript.length > 300;

  return (
    <div className="rounded-lg border border-surface-border p-5 space-y-3">
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">Transcript</h3>
      </div>
      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
        {expanded ? transcript : `${preview}${hasMore ? '…' : ''}`}
      </p>
      {hasMore && (
        <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
          {expanded ? <><ChevronUp className="w-4 h-4 mr-1" /> Show less</> : <><ChevronDown className="w-4 h-4 mr-1" /> Show full transcript</>}
        </Button>
      )}
    </div>
  );
}
```

### 10.3 `RubricScoreTable` Component

```tsx
// src/components/evaluations/RubricScoreTable.tsx
import type { CriterionScore } from '@/lib/types/evaluation.types';

interface Props { criteria: CriterionScore[] }

export function RubricScoreTable({ criteria }: Props) {
  return (
    <div className="rounded-lg border border-surface-border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 border-b border-surface-border">
          <tr>
            <th className="text-left px-4 py-3 font-medium text-slate-600">Criterion</th>
            <th className="text-center px-4 py-3 font-medium text-slate-600 w-20">Weight</th>
            <th className="text-center px-4 py-3 font-medium text-slate-600 w-20">Score</th>
            <th className="text-left px-4 py-3 font-medium text-slate-600">AI Feedback</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border">
          {criteria.map((c) => (
            <tr key={c.criterionId} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{c.name}</td>
              <td className="px-4 py-3 text-center text-slate-500">{c.weight}%</td>
              <td className="px-4 py-3 text-center">
                <span className={`font-semibold ${c.score >= 70 ? 'text-green-700' : c.score >= 50 ? 'text-amber-700' : 'text-red-700'}`}>
                  {c.score}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600 text-xs leading-relaxed">{c.feedback}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

---

## 11. Domain 5B — Grading: Pages & Components

### 11.1 `GradeForm` Component (Teacher)

```tsx
// src/components/grades/GradeForm.tsx
'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useCreateGrade } from '@/lib/hooks/useGrades';
import type { Evaluation } from '@/lib/types/evaluation.types';

const gradeSchema = z.object({
  finalMarks:     z.coerce.number().min(0).max(100_000),
  teacherNotes:   z.string().max(2000).optional(),
  overrideReason: z.string().max(1000).optional(),
});

type FormValues = z.infer<typeof gradeSchema>;

interface Props {
  submissionId: string;
  evaluation: Evaluation;
  totalMarks: number;
}

export function GradeForm({ submissionId, evaluation, totalMarks }: Props) {
  const [isOverride, setIsOverride] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(gradeSchema),
    defaultValues: { finalMarks: Number(evaluation.finalMarks) },
  });
  const { mutate: createGrade, isPending } = useCreateGrade(submissionId, form.setError);

  const aiMarks = Number(evaluation.finalMarks);
  const currentMarks = form.watch('finalMarks');
  const deviation = totalMarks > 0 ? Math.abs(currentMarks - aiMarks) / totalMarks : 0;
  const requiresReason = isOverride && deviation > 0.20;

  const handleApprove = () => {
    createGrade({ isAiApproved: true, finalMarks: aiMarks });
  };

  const handleOverrideSubmit = (values: FormValues) => {
    createGrade({
      isAiApproved: false,
      finalMarks: values.finalMarks,
      teacherNotes: values.teacherNotes,
      overrideReason: values.overrideReason,
    });
  };

  return (
    <div className="rounded-lg border border-surface-border p-6 space-y-5">
      <h3 className="text-sm font-semibold text-slate-700">Grade Submission</h3>

      {/* Approve AI score (fast path) */}
      {!isOverride && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            AI recommended mark: <span className="font-bold text-brand-700">{aiMarks.toFixed(1)} / {totalMarks}</span>
          </p>
          <div className="flex gap-3">
            <ConfirmDialog
              trigger={
                <Button className="flex-1" disabled={isPending}>
                  Approve AI Score
                </Button>
              }
              title="Approve AI Score?"
              description={`This will publish ${aiMarks.toFixed(1)} / ${totalMarks} as the student's final mark.`}
              confirmLabel="Approve & Publish"
              onConfirm={handleApprove}
            />
            <Button variant="outline" onClick={() => setIsOverride(true)} disabled={isPending}>
              Override
            </Button>
          </div>
        </div>
      )}

      {/* Override form */}
      {isOverride && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleOverrideSubmit)} className="space-y-4">
            <FormField
              name="finalMarks"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Final Marks (out of {totalMarks})</FormLabel>
                  <FormControl><Input type="number" step="0.5" {...field} /></FormControl>
                  {requiresReason && (
                    <p className="text-xs text-amber-600">
                      Deviation &gt; 20% from AI score — override reason required.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {requiresReason && (
              <FormField
                name="overrideReason"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Override Reason <span className="text-red-500">*</span></FormLabel>
                    <FormControl><Textarea rows={2} placeholder="Explain why you are deviating significantly from the AI score." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              name="teacherNotes"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Teacher Notes (visible to student)</FormLabel>
                  <FormControl><Textarea rows={3} placeholder="Additional feedback for the student…" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-3">
              <Button type="submit" className="flex-1" disabled={isPending}>
                {isPending ? 'Saving…' : 'Publish Grade'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setIsOverride(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      )}
    </div>
  );
}
```

### 11.2 `StudentResultsPanel` Component

Shown in the student's "My Submission" tab after grading is published.

```tsx
// src/components/grades/StudentResultsPanel.tsx
'use client';
import { useEvaluation } from '@/lib/hooks/useEvaluation';
import { useGrade } from '@/lib/hooks/useGrades';
import { RubricScoreTable } from '@/components/evaluations/RubricScoreTable';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

interface Props { submissionId: string }

export function StudentResultsPanel({ submissionId }: Props) {
  const { data: evalData, isLoading: evalLoading } = useEvaluation(submissionId);
  const { data: grade, isLoading: gradeLoading } = useGrade(submissionId);

  if (evalLoading || gradeLoading) return <LoadingSpinner />;
  if (!grade) return null;

  const evaluation = evalData?.evaluation;

  return (
    <div className="space-y-5">
      {/* Final mark hero */}
      <div className="rounded-xl bg-brand-50 border border-brand-100 p-6 text-center">
        <p className="text-sm text-brand-700 font-medium mb-1">Your Final Mark</p>
        <p className="text-5xl font-bold text-brand-900">{Number(grade.finalMarks).toFixed(1)}</p>
        <p className="text-sm text-brand-600 mt-1">
          {grade.isAiApproved ? 'AI score approved by teacher' : 'Adjusted by teacher'}
        </p>
      </div>

      {/* Teacher notes */}
      {grade.teacherNotes && (
        <div className="rounded-lg bg-slate-50 border border-surface-border p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Teacher Feedback</p>
          <p className="text-sm text-slate-700 leading-relaxed">{grade.teacherNotes}</p>
        </div>
      )}

      {/* AI overall feedback */}
      {evaluation?.aiFeedback && (
        <div className="rounded-lg bg-slate-50 border border-surface-border p-4">
          <p className="text-xs font-medium text-slate-500 mb-1">AI Feedback</p>
          <p className="text-sm text-slate-700 leading-relaxed">{evaluation.aiFeedback}</p>
        </div>
      )}

      {/* Per-criterion breakdown */}
      {evaluation?.rubricBreakdown && evaluation.rubricBreakdown.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Rubric Breakdown</p>
          <RubricScoreTable criteria={evaluation.rubricBreakdown} />
        </div>
      )}
    </div>
  );
}
```

### 11.3 Classroom Grades Page

**Route:** `/classrooms/:id/grades`  
**Auth:** `staff, admin, super_admin`  
**File:** `src/app/(app)/classrooms/[id]/grades/page.tsx`

```tsx
// src/app/(app)/classrooms/[id]/grades/page.tsx
import { PageHeader } from '@/components/shared/PageHeader';
import { ClassroomGradesTable } from '@/components/grades/ClassroomGradesTable';

export default function ClassroomGradesPage({ params }: { params: { id: string } }) {
  return (
    <div className="space-y-6 py-8 px-6">
      <PageHeader title="Class Grades" description="Grade summary across all assignments" />
      <ClassroomGradesTable classroomId={params.id} />
    </div>
  );
}
```

```tsx
// src/components/grades/ClassroomGradesTable.tsx
'use client';
import { useClassroomGrades } from '@/lib/hooks/useGrades';
import { DataTable } from '@/components/shared/DataTable';
import { formatDate } from '@/lib/utils/formatDate';

export function ClassroomGradesTable({ classroomId }: { classroomId: string }) {
  const { data, isLoading } = useClassroomGrades(classroomId);

  const columns = [
    { header: 'Student',    accessor: 'studentName' as const },
    { header: 'Assignment', accessor: 'assignmentTitle' as const },
    {
      header: 'AI Score',
      render: (row: any) => row.aiScore ? `${Number(row.aiScore).toFixed(1)}` : '—',
    },
    {
      header: 'Final Mark',
      render: (row: any) =>
        row.finalMarks
          ? `${Number(row.finalMarks).toFixed(1)} / ${row.totalMarks}`
          : <span className="text-slate-400 text-sm">Not graded</span>,
    },
    {
      header: 'Graded',
      render: (row: any) => row.gradedAt ? formatDate(row.gradedAt) : '—',
    },
    {
      header: 'Type',
      render: (row: any) =>
        row.isAiApproved === null ? '—' :
        row.isAiApproved ? <span className="text-xs text-green-700">AI approved</span>
                         : <span className="text-xs text-amber-700">Overridden</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={data?.data ?? []}
      isLoading={isLoading}
      emptyState={{ title: 'No grades yet', description: 'No submissions have been graded.' }}
    />
  );
}
```

---

## 12. Domain 5C — Notifications: Pages & Components

### 12.1 `NotificationBell` (Topbar)

Add to `src/components/layout/Topbar.tsx`:

```tsx
// src/components/notifications/NotificationBell.tsx
'use client';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNotifications } from '@/lib/hooks/useNotifications';
import { useNotificationStore } from '@/lib/stores/notifications.store';

export function NotificationBell() {
  // Lightweight poll — only fetches first 5 to get unread count
  useNotifications({ limit: 5 });
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  return (
    <Link href="/notifications" className="relative">
      <Button variant="ghost" size="icon" aria-label="Notifications">
        <Bell className="w-5 h-5 text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>
    </Link>
  );
}
```

In `Topbar.tsx`, add `<NotificationBell />` to the right-side action area alongside the user avatar dropdown.

### 12.2 Notifications Page

**Route:** `/notifications`  
**Auth:** all  
**File:** `src/app/(app)/notifications/page.tsx`

```tsx
// src/app/(app)/notifications/page.tsx
import { NotificationsContent } from '@/components/notifications/NotificationsContent';
import { PageHeader } from '@/components/shared/PageHeader';

export default function NotificationsPage() {
  return (
    <div className="space-y-6 py-8 px-6 max-w-2xl">
      <PageHeader title="Notifications" description="Your recent activity and alerts" />
      <NotificationsContent />
    </div>
  );
}
```

```tsx
// src/components/notifications/NotificationsContent.tsx
'use client';
import { useNotifications, useMarkAllRead } from '@/lib/hooks/useNotifications';
import { NotificationItem } from './NotificationItem';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Bell } from 'lucide-react';

export function NotificationsContent() {
  const { data, isLoading } = useNotifications({ limit: 50 });
  const { mutate: markAllRead, isPending } = useMarkAllRead();
  const notifications = data?.data ?? [];
  const unreadCount = data?.meta.unreadCount ?? 0;

  if (isLoading) {
    return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
    ))}</div>;
  }

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={<Bell className="w-10 h-10 text-slate-300" />}
        title="No notifications yet"
        description="You'll see alerts here when submissions are received, evaluated, or graded."
      />
    );
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => markAllRead()} disabled={isPending}>
            Mark all as read
          </Button>
        </div>
      )}
      <div className="space-y-2">
        {notifications.map((n) => (
          <NotificationItem key={n.id} notification={n} />
        ))}
      </div>
    </div>
  );
}
```

```tsx
// src/components/notifications/NotificationItem.tsx
'use client';
import { formatDate } from '@/lib/utils/formatDate';
import { useMarkNotificationRead } from '@/lib/hooks/useNotifications';
import { useNotificationStore } from '@/lib/stores/notifications.store';
import type { Notification } from '@/lib/types/notification.types';
import { cn } from '@/lib/utils/cn';
import { CheckCircle2, Loader2, Star } from 'lucide-react';

const TYPE_ICON: Record<Notification['type'], React.ReactNode> = {
  submission_received:  <CheckCircle2 className="w-5 h-5 text-blue-500" />,
  evaluation_complete:  <Star className="w-5 h-5 text-amber-500" />,
  grade_published:      <CheckCircle2 className="w-5 h-5 text-green-500" />,
};

export function NotificationItem({ notification }: { notification: Notification }) {
  const { mutate: markRead, isPending } = useMarkNotificationRead();
  const decrement = useNotificationStore((s) => s.decrement);

  const handleMarkRead = () => {
    if (notification.isRead) return;
    markRead(notification.id);
    decrement();
  };

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors',
        notification.isRead
          ? 'border-surface-border bg-white'
          : 'border-brand-100 bg-brand-50 hover:bg-brand-100',
      )}
      onClick={handleMarkRead}
    >
      <div className="shrink-0 mt-0.5">{TYPE_ICON[notification.type]}</div>
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm', !notification.isRead && 'font-semibold text-slate-800')}>
          {notification.title}
        </p>
        <p className="text-sm text-slate-600 mt-0.5">{notification.body}</p>
        <p className="text-xs text-slate-400 mt-1">{formatDate(notification.createdAt)}</p>
      </div>
      {!notification.isRead && (
        isPending
          ? <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />
          : <span className="h-2 w-2 rounded-full bg-brand-500 shrink-0 mt-2" />
      )}
    </div>
  );
}
```

---

## 13. Updated Assignment Detail Page (All Tabs Together)

Update the existing `src/app/(app)/classrooms/[id]/assignments/[assignmentId]/page.tsx` to add the new Domain 4–5 tabs. The final tab set:

**Staff / Teacher view:**

| Tab | Existing / New | Content |
|---|---|---|
| Overview | Existing | Description, weights, stats |
| Rubric | Existing | Read-only rubric |
| Attachments | Existing | File upload/download |
| Submissions | **NEW** | `SubmissionsTable` — all student submissions with status + Review links |

**Student view:**

| Tab | Existing / New | Content |
|---|---|---|
| Brief | Existing | Description + rubric (read-only) |
| Attachments | Existing | Download teacher files |
| My Submission | **NEW** | `MySubmissionPanel` — upload + status tracker |
| My Result | **NEW** | `StudentResultsPanel` — visible only after `graded` status |

**Tab visibility rules (add to `src/lib/utils/roleHelpers.ts`):**

```typescript
// Add to existing permissions map:
'submission:create':      ['student'],
'submission:view-all':    ['staff', 'admin', 'super_admin'],
'grade:create':           ['staff', 'admin', 'super_admin'],
'grade:view-own':         ['student'],
'notification:view':      ['super_admin', 'admin', 'staff', 'student'],
```

**Also update** the assignment detail's submission stats panel (already in the existing spec) to use a real query: when `submission.status = 'evaluated' | 'graded'`, count those as "Evaluated". Fetch `GET /assignments/:id/submissions` count from `meta.total` for the progress stats.

---

## 14. Updated Sidebar Navigation

Add to `src/components/layout/Sidebar.tsx` — "Grades" link visible inside classroom context for staff:

```tsx
// The Sidebar already has a Classrooms link. Within classroom pages, add to sub-navigation:
// (This is a context-sensitive nav item shown when the user is inside a /classrooms/:id/* route)

{ label: 'Grades', icon: GraduationCap, href: `/classrooms/${classroomId}/grades`, roles: ['staff', 'admin', 'super_admin'] },
{ label: 'Notifications', icon: Bell, href: '/notifications', roles: ['super_admin', 'admin', 'staff', 'student'] },
```

Add `GraduationCap` and `Bell` to the Lucide imports in `Sidebar.tsx`.

---

## 15. Role-Based UI Rules (Domains 4–5)

| Action | Visible to | Notes |
|---|---|---|
| Upload video | `student` | Only on published, non-deadline-exceeded assignments |
| Re-upload video | `student` | Only if `allowResubmission = true` |
| View Submissions tab | `staff, admin, super_admin` | Hidden for students |
| Review submission link | `staff, admin, super_admin` | In SubmissionsTable |
| Grade Form | `staff, admin, super_admin` | Disabled/hidden if status ≠ `evaluated` |
| My Submission tab | `student` | Hidden for staff |
| My Result tab | `student` | Hidden until `graded` |
| Classroom Grades page | `staff, admin, super_admin` | Sidebar link hidden for students |
| Notification Bell | all roles | Always visible in Topbar |

**Poll frequencies (respect user bandwidth):**
- Submission status polling: every 10 seconds (stops automatically when status = `evaluated` or `graded` or `failed`)
- Notification unread count polling: every 30 seconds

---

## 16. Testing Strategy

Follow the exact Vitest + React Testing Library + Playwright pattern from Domains 1–3. Add:

```
tests/
├── unit/
│   ├── VideoUploader.test.tsx           # File validation, size limit, type check
│   ├── SubmissionStatusTracker.test.tsx # Correct step highlighting per status
│   └── GradeForm.test.tsx               # Override reason required when deviation > 20%
│
├── integration/
│   ├── hooks/
│   │   ├── useVideoUpload.test.ts       # Mock API; verify 3-step sequence
│   │   └── useNotifications.test.ts    # Mark read invalidates query
│   └── components/
│       ├── EvaluationPanel.test.tsx
│       └── StudentResultsPanel.test.tsx
│
└── e2e/                                  # Playwright
    ├── submission.spec.ts                # Student: upload → confirm → poll status
    ├── grading.spec.ts                   # Teacher: approve AI score → grade published
    └── notifications.spec.ts            # Bell badge count; mark read
```

**Key test cases:**

| Area | Test |
|---|---|
| VideoUploader | Rejects files larger than 500MB |
| VideoUploader | Rejects non-video MIME types |
| VideoUploader | Shows progress bar during upload |
| SubmissionStatusTracker | Highlights correct step for each status value |
| SubmissionStatusTracker | Shows error state for `failed` status |
| GradeForm | `Override Reason` field appears when deviation > 20% |
| GradeForm | Approve button shows confirm dialog before submitting |
| StudentResultsPanel | Shows teacher notes when present |
| NotificationBell | Badge shows correct unread count |
| NotificationItem | Marks notification as read on click |
| useVideoUpload | Calls upload-url → S3 PUT → confirm in order |
| useSubmissionDetail | Polls every 10s when status is in-flight |
| useSubmissionDetail | Stops polling when status = `evaluated` |

---

## 17. Appendix — API Endpoint Map (Frontend Consumption)

### Domain 4 — Submissions

| Method | Path | Frontend Usage |
|---|---|---|
| `POST` | `/assignments/:id/submissions/upload-url` | `submissionsApi.requestUploadUrl` in `useVideoUpload` |
| Direct PUT | S3 pre-signed URL | `submissionsApi.uploadToS3` (XHR with progress) |
| `POST` | `/assignments/:id/submissions/:sid/confirm` | `submissionsApi.confirmUpload` in `useVideoUpload` |
| `GET` | `/assignments/:id/submissions/mine` | `submissionsApi.getMySubmission` in `useMySubmission` |
| `GET` | `/assignments/:id/submissions` | `submissionsApi.list` in `useSubmissions` — teacher only |
| `GET` | `/submissions/:id` | `submissionsApi.getById` in `useSubmissionDetail` (polled) |

### Domain 5A — Evaluations

| Method | Path | Frontend Usage |
|---|---|---|
| `GET` | `/submissions/:id/evaluation` | `evaluationsApi.getBySubmission` in `useEvaluation` |

### Domain 5B — Grading

| Method | Path | Frontend Usage |
|---|---|---|
| `POST` | `/submissions/:id/grade` | `gradesApi.create` in `useCreateGrade` — `GradeForm` submit |
| `GET` | `/submissions/:id/grade` | `gradesApi.getBySubmission` in `useGrade` |
| `GET` | `/classrooms/:id/grades` | `gradesApi.listByClassroom` in `useClassroomGrades` |

### Domain 5C — Notifications

| Method | Path | Frontend Usage |
|---|---|---|
| `GET` | `/notifications` | `notificationsApi.list` in `useNotifications` (polled every 30s) |
| `PATCH` | `/notifications/:id/read` | `notificationsApi.markRead` in `useMarkNotificationRead` |
| `PATCH` | `/notifications/read-all` | `notificationsApi.markAllRead` in `useMarkAllRead` |

---

*End of VideoEval Frontend Developer Guide — Domains 4 & 5*  
*Implementation follows the exact same patterns established in `VideoEval_Frontend_TechSpec.md` (Domains 1–3). All shared components, hooks, and utilities are reused as-is.*
