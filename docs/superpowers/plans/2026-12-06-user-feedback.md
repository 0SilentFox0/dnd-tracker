# User Feedback Inbox Implementation Plan

> **For agentic workers:** Use this plan task-by-task with the native executing-plans workflow.

**Goal:** Add a screenshot-enabled feedback form and an owner-only four-column feedback board.

**Architecture:** Persist submissions in a dedicated database table and images in a private Supabase Storage bucket. Authenticated API routes handle signed upload tickets and submission; admin-only APIs list submissions, sign image URLs and update status. Existing account and admin shells provide navigation.

**Tech Stack:** Next.js App Router, Prisma/Postgres, Supabase Storage, next-intl, existing admin access guards and HUD components.

**Spec:** `docs/superpowers/specs/2026-12-06-user-feedback-design.md`

## Global Constraints

- Only authenticated users can submit feedback.
- Only platform admins can read submissions or screenshot URLs.
- Status values are `todo`, `in_progress`, `done`, `rejected`.
- Screenshots are PNG/JPEG/WebP, up to 5 files and 5 MB per file.
- User copy is provided in English and Ukrainian.

## Review Focus

- Forged storage paths from another user are rejected at submission.
- Non-admin requests cannot list feedback or mint screenshot URLs.
- Invalid image formats, oversized images, and empty or oversized messages are rejected.
- Attachment order and `[Image #N]` references stay aligned.
- Invalid status updates are rejected.

### Task 1: Persist feedback and secure screenshot uploads

**Files:** Prisma schema, SQL migration, `lib/server/feedback/*`, authenticated feedback upload and submission API routes.

- [x] Add `Feedback` model/table and indexes, with author relation and JSON attachment path list.
- [x] Add private bucket upload tickets, MIME/size/count/path validation, and authenticated submission service.
- [x] Add user-facing API responses that do not expose storage credentials or other users' data.

### Task 2: Add user feedback form

**Files:** `/feedback` page and client, profile navigation, API client if needed, English/Ukrainian messages.

- [x] Add accessible message and screenshot controls, upload progress, removable attachments, and `[Image #N]` insertion.
- [x] Submit to authenticated endpoint and show confirmation/error states.
- [x] Add Feedback link in account navigation and route locale scope.

### Task 3: Add admin board and triage API

**Files:** admin list/status API routes, admin server service, `/admin/feedback` page/client, `AdminNav`, admin translations.

- [x] Add owner-only list and status update APIs; return short-lived signed screenshot URLs only to admins.
- [x] Render four status columns and a detail panel with message and screenshots.
- [x] Allow status changes among the four documented values and add responsive navigation.

### Task 4: Verify implementation

- [x] Run targeted ESLint on changed TypeScript files and `git diff --check`.
- [ ] Complete `pnpm build`; Prisma generation and Next compilation passed, but the global TypeScript stage stalled without output and had to be interrupted.
