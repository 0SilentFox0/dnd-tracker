# Campaign call (voice + optional camera) — implementation plan

Research and decisions: `docs/superpowers/research/2026-11-28-campaign-video-call.md`.

**Decisions (owner, 2026-11-28)**
- Provider: LiveKit Cloud now; later self-hosted LiveKit with the same code (only URL and keys change).
- Joining is explicit (a "Join call" button). Mic is on after join. Camera is off; each user turns it on.
- One room per campaign: `campaign-<campaignId>`. Members only: DM and players of this campaign. Demo campaigns: no call.
- No DB migration in the MVP.

**Prerequisites (owner):** a LiveKit Cloud project, and `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` set in `.env.local` and in Vercel (Preview + Production).

**Branch:** `feat/campaign-call` in worktree `../dnd-tracker-call`. Tests: agents write tests but don't run them; one full run at the end.

## Reuse
- Auth and access: `requireCampaignAccess` and `errorResponse` from `lib/utils/api/api-auth.ts`, plus `lib/constants/api-errors.ts`.
- Layout mount point: `app/campaigns/[id]/layout.tsx`, next to `NotificationsHost` and with the same `!isDemo` guard.
- i18n: a new namespace `call`, added to `CAMPAIGN_NAMESPACES` (`lib/i18n/core-namespaces.ts`).
- Floating UI: check `components/hud` and `components/common` first, before writing a new panel.

## Tasks

### 1. Token endpoint
- Deps: `livekit-server-sdk` (server), `livekit-client` and `@livekit/components-react` (client). Keep the lockfile in sync, since `--frozen-lockfile` is enforced on Vercel.
- `lib/server/call/livekit.ts`:
  - `isCallConfigured(): boolean`
  - `createCallToken({ campaignId, userId, name, isDM }): Promise<string>`
  - The grant gives: `roomJoin`, `room=campaign-<id>`, `canPublish`, `canSubscribe`, TTL 6 h. The participant name and metadata (`{ role }`) are set on the token itself.
  - The secret never appears in logs, errors or responses.
- `app/api/campaigns/[id]/call/token/route.ts`:
  - `POST` goes through `requireCampaignAccess(id)` and returns `{ token, url }`.
  - If LiveKit is not configured, return 503 with a new `CALL_NOT_CONFIGURED` error key.
  - For a demo campaign, return 403.
  - The display name is the player's character name if they have one, otherwise the profile display name.
- Tests in `__tests__/`:
  - a non-member gets 403/404;
  - with no env vars set, the route returns 503;
  - the token payload has the right room and identity (decode the JWT).

### 2. Client API + hooks
- `lib/api/call.ts`: `getCallToken(campaignId)`.
- `lib/hooks/call/` with an `index.ts` barrel:
  - `useCallSession(campaignId)` returns `{ status: 'idle'|'connecting'|'connected'|'error', join, leave, token, url }`. It is state only; the media itself is handled by LiveKit components.
  - `useCallControls()` wraps the mic, camera and device-selection hooks from `@livekit/components-react` into one object.
- Grouped outputs as objects (repo convention).

### 3. Call host in the layout
- `components/call/CallHost.tsx` (client), rendered in `app/campaigns/[id]/layout.tsx` when `!isDemo`.
- `LiveKitRoom` connects only after `join()`, so no media connection exists until the user opts in. Room options: `adaptiveStream: true`, `dynacast: true`, video simulcast presets of 180p and 360p.
- The call survives navigation between battle, show and scenario, because it lives in the layout. Leaving the campaign disconnects it.
- Lazy-load the LiveKit bundle (`next/dynamic`) so pages without a call don't pay for it.

### 4. UI: floating call dock
- `components/call/CallDock.tsx` contains:
  - a collapsed pill: join button, participant count, mic toggle;
  - an expanded strip of small tiles (camera, or an avatar with the name when the camera is off);
  - a speaking highlight;
  - leave, camera and device menu;
  - a "hide others' video" toggle.
- The dock must not cover battle controls. Make it draggable or snap it to corners, and check it against the HUD on the battle map and on show.
- Mobile: tiles collapsed by default (audio-only view); expanding is optional.
- Remote audio: use `RoomAudioRenderer`. Check how this mixes with the soundboard and music players (no ducking in the MVP).
- `messages/{uk,en}/call.json`. Add an entry to `lib/onboarding/whats-new.ts` and `whatsNew.<id>` keys in both locales.

### 5. Docs and finish
- `docs/architecture/call.md` (new), with a link from `docs/architecture/README.md`. Update `docs/STATUS.md`.
- Add `LIVEKIT_*` to `.env.example` and to the ops/platform docs.
- `/simplify` on the branch diff, a final Opus review, and the full `pnpm test:run`.

## Verification
- Local: DM and a player (accounts from the memory note `reference-test-accounts.md`) in two browser profiles, plus a phone on LAN via `next start`. Check:
  - join, mic, camera on and off;
  - navigating battle ↔ show ↔ scenario does not drop the call;
  - CPU and network in DevTools during a battle with FX and 5 tiles.
- Preview deploy with real Vercel env: a session with 3+ people on different networks, including mobile internet. Then check the minutes in the LiveKit dashboard.

## Later (not MVP)
- A per-campaign toggle "call enabled" (needs a migration).
- Audio ducking of music while people speak.
- A self-hosted LiveKit node, as part of `docs/product/infra-prod-plan-2026-10-28.md`.
