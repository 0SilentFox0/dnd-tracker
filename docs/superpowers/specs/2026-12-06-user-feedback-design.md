# User feedback inbox

## Goal

Let signed-in users report feedback with screenshots, then let the owner triage submissions in the existing `/admin` area.

## User experience

- Add a feedback page reachable from the account navigation.
- The form accepts a message and up to five PNG/JPEG/WebP screenshots, each up to 5 MB.
- Inserting an uploaded screenshot adds a matching `[Image #N]` reference to the message. Submission keeps message text and ordered storage paths together.
- Show a success state after saving. No user-facing ticket thread or email workflow in this version.

## Admin experience

- Add `/admin/feedback` beside Overview, Security and Ops.
- Show four status columns: `todo`, `in_progress`, `done`, `rejected`.
- Cards show a short message preview, author and creation time. Opening a card shows full text and private screenshot previews.
- Admin can change status from the detail view. Initial status is `todo`.

## Data and access

- Store feedback in a new `feedback` table with author id, message, ordered attachment paths, status and timestamps.
- A private Supabase Storage bucket holds screenshots. Upload tickets and submission are restricted to authenticated users; object paths must belong to the submitting user. Only platform admins receive short-lived signed read URLs.
- Every admin API uses `requirePlatformAdmin`; every page uses `assertAdmin`.
- Keep feedback message length bounded (5,000 chars), require non-empty text, and validate attachment count, image MIME type and path ownership.
- Add English and Ukrainian copy.

## Out of scope

- Replies, assignment, priorities, email notifications, anonymous submissions, screenshot markup and user-visible status tracking.
