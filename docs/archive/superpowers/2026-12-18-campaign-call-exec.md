# Campaign call (Part B) — execution plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** members of a campaign join a LiveKit voice call (cameras on Legend) that exists only while a game session is active, survives navigation inside the campaign, docks per context (page, battle, show console, show stage, phone sheet), is gated by the DM's plan, disconnects everyone when the session ends, and keeps an active session from idle auto-end while people are in it.

**Architecture:** server `lib/server/call/` (LiveKit token, room delete, presence) hangs off the Part A session service; the client keeps a LiveKit-free `CallProvider` in the campaign layout and loads all LiveKit code (`components/call/room/*`, `lib/hooks/call/room/*`) through `next/dynamic` on the first join. Surfaces register DOM slots; one dock portals into the latest slot or floats bottom-right.

**Tech stack:** `livekit-server-sdk`, `livekit-client`, `@livekit/components-react` (hooks + `RoomAudioRenderer` only), TanStack Query, Pusher (existing `session-changed`), next-intl.

**Spec:** `docs/superpowers/plans/2026-11-28-campaign-video-call.md` — Part B (B1–B5), Verification → Part B, Costs. Research: `docs/superpowers/research/2026-11-28-campaign-video-call.md`. Part A exec plan + ledger: `docs/superpowers/plans/2026-12-17-game-session-exec.md`, `.superpowers/sdd/2026-12-17-game-session-exec/progress.md`. **Part C (camera on token) is out of scope** — later, branch `feat/token-cams`.

## Global constraints
- Worktree `/Users/silentfox/Work/dnd-tracker-session`, branch `feat/campaign-call` (on top of `feat/game-session`). Never touch `/Users/silentfox/Work/dnd-tracker`.
- Implementers write tests but **do not run** vitest/eslint/tsc/full suite; the controller runs the checks listed per batch.
- Layering: route → `lib/api/call.ts` → `lib/hooks/call/` → `types/call.ts`; components never import `lib/api` or call `fetch`. No LiveKit import anywhere in the eager graph (see D3).
- No Cyrillic in code/comments; texts in `messages/{uk,en}/call.json` (+ `errors.json`, `billing.json`, `whatsNew.json`, `help.json`); non-React code returns keys.
- Errors `{ error, issues? }` via `errorResponse` + `API_ERRORS`, both locales.
- Secrets: `LIVEKIT_API_SECRET`/`LIVEKIT_API_KEY` never in logs, errors, responses or client bundles; only `LIVEKIT_URL` reaches the client (inside the token response). Don't print `.env.local`.
- Egress: no polling for presence; LiveKit `listParticipants` only inside the server idle re-check.
- Design: restrained, gold only for meaning (speaking ring neutral light); tools = `HudToolTile` (icon + tooltip with hotkey); badges only `HudPill`; dialogs/sheets `ResponsiveDialog`; confirms `useConfirm`.
- Minimal comments (one-line "why" only, English).
- Commit after each task: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; keep the repo's git email.
- Pushing: none. A preview push only after the owner's "так" (build minutes); Vercel Preview + Production need `LIVEKIT_*` first (owner prerequisite).

## Reuse (scan 2026-12-18)

| Need | Reused | Where |
|---|---|---|
| Active session, lazy idle end | `getActiveSession`, `endIfIdle`, `endIdleSessions`, `endGameSession` | `lib/server/sessions/service.ts` |
| Session events | `announceSessionChange` / `SESSION_CHANGED_EVENT` on the per-user notify channel; `useSessionChangedSync` | `lib/server/sessions/events.ts`, `lib/hooks/sessions` |
| Active session + call availability on the client | `GET sessions/active` → `ActiveSessionResponse.call` (already in the type, all false today), `useActiveSession` (`staleTime: Infinity`, invalidated by the event) | `lib/server/sessions/handlers.ts`, `types/sessions.ts` |
| Client idle watch | `useSessionIdleWatch` (extend with call presence) | `lib/hooks/sessions/use-session-idle-watch.ts` |
| Session UI hooks into the call | `GameSessionButton` (start → join), `SessionLiveNotice`/`useSessionLiveNotice` toasts (add "Join call" action), `GameSessionHost` in the layout | `components/sessions`, `app/(app)/campaigns/[id]/layout.tsx` |
| Access + API plumbing | `withAccess`, `requireCampaignAccess` (`isDM`, `campaign.demoOwnerId`), `isDemoCopy`, `checkRateLimit`/`rateLimitResponse`, `errorResponse`, `handleApiError` (maps `ContentError` → 403 `planFeature`) | `lib/utils/api` |
| Plan gating | `PLAN_FEATURE_KEYS`/`PLAN_FEATURES`/`OPEN_FEATURES`, `getCampaignPlan`, `assertFeature`, `hasFeature` (`lib/utils/billing/plan.ts`), `COMPARE_SECTIONS` (`plan-display.ts`), `PLAN_UPSELL_EVENT` (+ mounted `PlanUpsellListener`, `detail` = message) | `lib/constants/plans.ts`, `lib/server/billing/entitlements.ts`, `lib/utils/billing/upsell.ts` |
| Security headers | `PERMISSIONS_POLICY` (`next.config.ts`), `RESOURCES`/`connect-src` + `mediaOrigin()` pattern (`lib/security/csp.ts`, used by `next.config.ts` and `proxy.ts`); tests `lib/__tests__/security-headers.test.ts`, `lib/security/__tests__/csp.test.ts`, `lib/__tests__/csp-media-origin.test.ts` | |
| Cron | idle end already runs from `app/api/cron/assistant-cleanup/route.ts` (`endIdleSessions`) — presence check plugs into `endIfIdle`, no new cron | |
| UI kit | `HudToolTile`, `HudIconButton`, `HudFormMenu`, `HudPill`, `HudTabs`, `HudBlock` + `HudBlockKey`/`useHudVisibility` (battle `H`), `SceneTopButtons` (`components/battle/scene/layout/SceneShared.tsx`), `DesktopBattleLayout`/`MobileBattleLayout`, `ShowControlRail` (`HudTabs`), `PlayerStageChrome`, `ResponsiveDialog` (phone sheet), `useToasts`/`ToastHost`, `useIsMobile`, `createStorageValue`, `usePusherChannel`, `shortcutBlocked` (`lib/hooks/common/shortcut-guard.ts`) | |
| Onboarding | `lib/onboarding/whats-new.ts` (date-slug ids), help articles `lib/onboarding/help/{dm,player}.ts` + `messages/*/help.json` | |

**New because nothing fits:** LiveKit server wrapper (token, delete room, presence); the call controller/provider (join state machine, mic pre-grab); the dock slot registry and dock (no generic portal-slot or video-tile component exists); auto-leave timers.

## Decisions / rulings (beyond the spec)
- **D1 Packages (pinned exact):** `livekit-client@2.26.3`, `@livekit/components-react@2.9.26`, `livekit-server-sdk@2.20.2`. **`@livekit/components-styles` is not installed** (spec: no styles, no prefabs). Peers checked via `npm view`: components-react wants `react >=18`, `react-dom >=18`, `livekit-client ^2.20.1`, `tslib ^2.6.2`, optional `@livekit/krisp-noise-filter` → fine with React 19.2.3. livekit-client peers `@types/dom-mediacapture-record ^1`; server SDK needs Node ≥ 19 (local 22, Vercel 22). pnpm 9 auto-installs peers; if `pnpm install --frozen-lockfile` warns about `tslib`/`@types/dom-mediacapture-record`, add them explicitly (`tslib` dep, types devDep). Commit `pnpm-lock.yaml`.
- **D2 No `openCallRoom`:** LiveKit auto-creates the room on first join with Cloud defaults (empty timeout 300 s), which matches the spec; the session, not the room, owns the lifecycle (`deleteRoom` at end). Saves a plan read + API call per session start. Cost if wrong: add `createRoom` in the token handler.
- **D3 Bundle split:** eager (layout) code = `components/call/{CallProvider,CallHost,CallToolTile,CallDockFrame}.tsx`, `lib/hooks/call/*` (barrel) — no `livekit*` import. LiveKit code only in `components/call/room/*` and `lib/hooks/call/room/*` (own barrel, imported only from `components/call/room`). `CallHost` loads `room/CallRoom` with `next/dynamic({ ssr: false })` when status leaves `idle`; prefetch with `void import(...)` once a session is active and the call is available. A guard test enforces this (B2 tests).
- **D4 Presence in idle (Part A ruling follow-up):** idle = no source rows **and nobody in the call**. Server: `endIfIdle` calls `callPresence(sessionId)` **only after the DB says idle**: `'present'` or `'unknown'` (configured but LiveKit error other than room-not-found) → not idle, `last = now`; `'empty'` (no room, 0 participants, or call not configured) → idle as today. Client: `useSessionIdleWatch` treats `callParticipants > 0` as activity each tick. `endedAt` stays the last DB activity (+1 ms); a talk-only tail after the last DB row is not counted in duration — accepted until LiveKit webhooks (spec "Later").
- **D5 Session end:** `endGameSession` (count > 0) → `after(() => closeCallRoom(sessionId))` (server disconnects all, errors logged without secrets, never thrown). Client: `CallProvider` leaves when the active session id changes or becomes null, and treats LiveKit `Disconnected` with reason `ROOM_DELETED`/`PARTICIPANT_REMOVED` as a normal end (no error toast; the existing session notice already toasts "Session ended" for players).
- **D6 Join gesture:** `join({ ready? })` calls `navigator.mediaDevices.getUserMedia({ audio: true })` synchronously inside the click (LiveKit-free), awaits `ready` (the start mutation for the DM), then the token, then hands the track to `CallRoom` to publish as `Track.Source.Microphone`. Mic denied → join listen-only + toast `call.micBlocked`.
- **D7 Availability:** `ActiveSessionResponse.call` = `CallAvailability` `{ configured, voice, video }` computed by `callAvailability(campaign)` (configured && plan feature; demo copy → all false). No call UI when `!configured`; locked tile when `configured && !voice` (DM click → upsell `call.voiceLocked.dm`; players see nothing).
- **D8 i18n scope:** the dock is in the layout → `call` joins `CAMPAIGN_BASE` in `lib/i18n/route-scopes.ts` and `CAMPAIGN_NAMESPACES`; keep `call.json` small (≤ ~40 keys); raise `CAMPAIGN_BASE_LIMIT_KB` by the measured delta only (same as the Part A `common.sessionNotice` ruling).
- **D9 Hotkey `M`:** single listener in `CallProvider` while connected; ignored on `shortcutBlocked(e)`, `e.repeat`. The show deck editor uses `KeyM` (`ANIMATE_KEY`, `lib/hooks/show/canvas/canvas-keys.ts`, no `preventDefault`) → the editor calls `useSuppressCallHotkey()` (counter in the call hotkey store) while mounted.
- **D10 Dock mode storage:** `createStorageValue<Partial<Record<CallDockVariant, CallDockMode>>>('call-dock-mode')`; an entry exists only after the user picks a mode for that variant (= "pinned"); otherwise variant defaults (`resolveDockMode`, Task 3). Phones ignore it (always collapsed + sheet).
- **D11 Suppressed slots:** a surface that wants audio only (show console `clean`/fullscreen, battle on phones) calls `useCallDockSlot(null, 'none')` → the dock renders no tiles while it is the top slot (tile only).
- **D12 Token name:** `users.displayName` (one `select`), metadata `{ role: 'dm' | 'player' }`; identity = `userId` (Part C depends on it).

## Review focus
1. Token without an active session → 409 `SESSION_NOT_ACTIVE`; token for a Hero campaign never allows `camera`; `screen_share` never granted (B1 tests).
2. Session ends while a stale tab is connected → room deleted server-side, tab disconnected; ending twice deletes once (B1 test: idempotent end → no second `deleteRoom`).
3. Players talking, no DB rows for 20 min → session **not** auto-ended (server presence + client watch); LiveKit down → session not ended (`'unknown'`) (B1 tests).
4. Collapsed dock and phone closed sheet mount **no** `<video>` (B3 tests).
5. Navigating dashboard → battle → show → scenario keeps one `Room` (provider in layout; no reconnect) — live check.
6. Nothing from `livekit-*` in the layout's eager graph (guard test).

---

## Batch 1 (one Sonnet dispatch): B1 + B2 — deps, features, headers, server, token route, client API + LiveKit-free hooks

### Task 1: deps, plan features, security headers

**Files:** `package.json`, `pnpm-lock.yaml`, `lib/constants/plans.ts`, `lib/utils/billing/plan-display.ts`, `messages/{uk,en}/billing.json`, `messages/{uk,en}/errors.json` (`planFeature` select), `next.config.ts`, `lib/security/csp.ts`; tests `lib/utils/billing/__tests__/plan-display.test.ts`, `lib/__tests__/security-headers.test.ts`, `lib/security/__tests__/csp.test.ts` (or a new `lib/__tests__/csp-call-origin.test.ts` mirroring `csp-media-origin.test.ts`), the existing plans/entitlements tests (`grep -rl OPEN_FEATURES lib --include='*.test.ts'`).

- [ ] `pnpm add -E livekit-client@2.26.3 @livekit/components-react@2.9.26 livekit-server-sdk@2.20.2` (D1); run `pnpm install --frozen-lockfile` once to confirm the lockfile is in sync; note any peer warnings in the report.
- [ ] `PLAN_FEATURE_KEYS` += `'callVoice'`, `'callVideo'`; `PLAN_FEATURES`: free both false, hero `callVoice: true, callVideo: false`, legend both true; `OPEN_FEATURES` both true.
- [ ] `COMPARE_SECTIONS` `game` rows += `{ kind: 'feature', key: 'callVoice' }`, `{ kind: 'feature', key: 'callVideo' }`; billing perks/compare labels in both locales (en: "Voice call in sessions", "Cameras in the call"; uk: "Голосовий дзвінок у сесії", "Камери в дзвінку"); `errors.planFeature` select += `callVoice {Voice call}` / `callVideo {Cameras in the call}` (uk: `{Голосовий дзвінок}` / `{Камери в дзвінку}`).
- [ ] `next.config.ts` `PERMISSIONS_POLICY`: `camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()`.
- [ ] `csp.ts` (stays dependency-free): `callOrigins(): string` from `process.env.LIVEKIT_URL` → `` ` https://<host> wss://<host>` `` plus `` ` https://*.livekit.cloud wss://*.livekit.cloud` `` when the host ends with `.livekit.cloud` (region failover); `''` when unset/invalid. Append to `connect-src` next to `mediaOrigin()`.
- Tests: plan-display rows include both features with hero ✓/✗ and legend ✓/✓; `resolveAccess`/`hasFeature` mode `off` → both true, `on` + hero → `callVoice` true/`callVideo` false, free → both false; headers: `camera=(self)`, `microphone=(self)`; `connect-src` contains `wss://proj.livekit.cloud` and `wss://*.livekit.cloud` with `LIVEKIT_URL=wss://proj.livekit.cloud`, a self-hosted `wss://rtc.example.com` gives only that host, unset → no `livekit` substring.

### Task 2: server LiveKit wrapper, session coupling, presence in idle

**Files:** create `lib/server/call/livekit.ts`, `lib/server/call/availability.ts`, `lib/constants/call.ts`, `types/call.ts`; modify `lib/server/sessions/service.ts` (`endGameSession`, `endIfIdle`), `lib/server/sessions/handlers.ts` (`activeSessionHandler`), `types/sessions.ts` (`ActiveSessionResponse.call: CallAvailability`), `lib/constants/api-errors.ts` + `messages/{uk,en}/errors.json`, `.env.example`; tests `lib/server/call/__tests__/livekit.test.ts`, `lib/server/call/__tests__/availability.test.ts`, extend `lib/server/sessions/__tests__/{service,idle-end,handlers}.test.ts`.

```ts
// types/call.ts
export type CallAvailability = { configured: boolean; voice: boolean; video: boolean };
export type CallToken = { token: string; url: string; video: boolean; sessionId: string };
export type CallStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';
export type CallDockVariant = 'page' | 'battle' | 'showConsole' | 'showStage' | 'none';
export type CallDockMode = 'collapsed' | 'speaker' | 'strip';
export type CallPresence = { participants: number; speaking: boolean; micOn: boolean; cameraOn: boolean };
export type CallLeaveReason = 'user' | 'sessionEnded' | 'alone' | 'silence' | 'error';

// lib/constants/call.ts
export const CALL_TOKEN_TTL = '10m';
export const CALL_TOKEN_RATE_LIMIT = { limit: 20, windowSeconds: 10 * 60 };
export const CALL_ALONE_LEAVE_MS = 5 * 60_000;
export const CALL_SILENCE_LEAVE_MS = 30 * 60_000;
export const CALL_MAX_TILES = 6;
export const CALL_VIDEO = { width: 320, height: 180, fps: 15, maxBitrate: 150_000 } as const;
export const CALL_SPEAKER_FADE_MS = 3_000;
export const CALL_MUTE_KEY = 'KeyM';

// lib/server/call/livekit.ts  ('server-only')
export function isCallConfigured(): boolean;                 // all three LIVEKIT_* set
export const callRoomName = (sessionId: string) => `session-${sessionId}`;
export function createCallToken(i: { sessionId: string; userId: string; name: string; isDM: boolean; video: boolean }): Promise<string>;
export function closeCallRoom(sessionId: string): Promise<void>;   // deleteRoom; not-found = ok; other errors logged, never thrown
export function callPresence(sessionId: string): Promise<'present' | 'empty' | 'unknown'>;
// lib/server/call/availability.ts
export function callAvailability(campaign: { id: string; demoOwnerId?: string | null; kind: string }): Promise<CallAvailability>;
```
- [ ] `createCallToken`: `AccessToken(key, secret, { identity: userId, name, ttl: CALL_TOKEN_TTL, metadata: JSON.stringify({ role }) })`, grant `{ room, roomJoin: true, canSubscribe: true, canPublish: true, canPublishData: false, canUpdateOwnMetadata: false, canPublishSources: video ? [MICROPHONE, CAMERA] : [MICROPHONE] }` (`TrackSource` from `livekit-server-sdk`).
- [ ] `RoomServiceClient` host = `LIVEKIT_URL` with `wss:`→`https:` (`ws:`→`http:`); created lazily per call (no module-level env read at import, tests set env per case).
- [ ] Logging: `logger.warn('[call] deleteRoom failed', { sessionId }, err)` — the error object must not carry the secret (LiveKit errors don't; never log the client/options).
- [ ] `endGameSession`: after the claim (`count > 0`), `after(() => closeCallRoom(sessionId))` — only when `isCallConfigured()`.
- [ ] `endIfIdle`: after `isSessionIdle(last, now)` is true → `presence = await callPresence(session.id)`; `!== 'empty'` → return `{ ended: false, last: now }` (D4). The idle route's 409 then carries `lastActivityAt = now`, which the client watch already adopts.
- [ ] `callAvailability`: demo copy (`isDemoCopy`) or template → all false; `configured = isCallConfigured()`; `plan = getCampaignPlan(id)` only when configured; `voice/video = configured && hasFeature(plan, …)`.
- [ ] `activeSessionHandler`: `call: await callAvailability(access.campaign)`.
- [ ] `API_ERRORS.CALL_NOT_CONFIGURED` → `errors.callNotConfigured` (en "Voice call is not configured on this server", uk "Голосовий дзвінок не налаштовано на цьому сервері").
- [ ] `.env.example`: `LIVEKIT_URL=`, `LIVEKIT_API_KEY=`, `LIVEKIT_API_SECRET=` with a one-line comment (build-time for CSP).
- Tests (mock `livekit-server-sdk` → isolated project): token grant for hero has sources exactly `['microphone']` (protocol enum values), legend has microphone+camera, never `screen_share`, `canPublishData` false, room `session-<id>`, identity = userId, ttl `10m`; `closeCallRoom` swallows a thrown error and logs once without `LIVEKIT_API_SECRET` in any logged arg; not-found → no warn; `callPresence` → present (2 participants), empty (0 / not-found / unconfigured), unknown (other error); `endGameSession` calls `closeCallRoom` once, not on the idempotent second end, and survives its failure; `endIfIdle` with DB idle + presence `present` → not ended, `last ≈ now`; `unknown` → not ended; `empty` → ended as before; presence never called when DB not idle; `endIdleSessions` skips a session with people in the call; `GET active` returns `call` from `callAvailability` (configured + hero → `{true,true,false}`, unconfigured → all false, demo → all false).

### Task 3: token route, client API, LiveKit-free hooks

**Files:** create `app/api/campaigns/[id]/call/token/route.ts`, `lib/server/call/handlers.ts`, `lib/api/call.ts`, `lib/hooks/call/{index.ts,call-context.ts,use-call-controller.ts,use-call-auto-leave.ts,use-call-dock-slot.ts,use-call-dock-mode.ts,use-call-hotkey.ts}`, `lib/utils/call/dock.ts`; tests `lib/server/call/__tests__/handlers.test.ts`, `lib/hooks/call/__tests__/*.test.tsx`, `lib/utils/call/__tests__/dock.test.ts`, `lib/__tests__/call-bundle-split.test.ts`.

**Route** `POST /api/campaigns/[id]/call/token` → `callTokenHandler(campaignId): Promise<NextResponse>` (thin route):
1. `withAccess` (members); demo copy → 403 `DEMO_FEATURE_DISABLED`.
2. `checkRateLimit({ userId, scope: 'call-token', battleId: campaignId, ...CALL_TOKEN_RATE_LIMIT })` → 429.
3. `!isCallConfigured()` → 503 `CALL_NOT_CONFIGURED`.
4. `getActiveSession(campaignId)` → null → **409 `SESSION_NOT_ACTIVE`**.
5. `plan = getCampaignPlan(campaignId)`; `assertFeature(plan, 'callVoice')` (→ 403 `planFeature` via `handleApiError`); `video = hasFeature(plan, 'callVideo')`.
6. `displayName` via one `user.findUnique({ select: { displayName: true } })`; → `200 CallToken { token, url: LIVEKIT_URL, video, sessionId }`.

**Client:**
```ts
// lib/api/call.ts
export const getCallToken = (campaignId: string): Promise<CallToken> => /* POST */;

// lib/hooks/call/call-context.ts — two contexts so presence ticks don't re-render controls
export type CallControls = {
  availability: CallAvailability | null; status: CallStatus; video: boolean;
  join(opts?: { ready?: Promise<unknown> }): void; leave(reason?: CallLeaveReason): void;
  toggleMic(): void; toggleCamera(): void;           // no-ops until CallRoom registers handlers
};
export function useCall(): CallControls;              // safe default (availability null, join no-op) outside the provider
export function useCallPresence(): CallPresence;
// lib/hooks/call/use-call-controller.ts — state machine used only by CallProvider
export function useCallController(campaignId: string): {
  controls: CallControls; presence: CallPresence;
  room: { token: CallToken; micTrack: MediaStreamTrack | null } | null;   // CallHost mounts CallRoom when non-null
  bridge: { setPresence(p: CallPresence): void; register(h: { toggleMic(): void; toggleCamera(): void }): void; onDisconnected(reason: CallLeaveReason): void };
};
export function useCallAutoLeave(input: { connected: boolean; participants: number; lastSpeechAt: number }, onLeave: (r: 'alone' | 'silence') => void): void;
export function useCallDockSlot(variant: CallDockVariant): (el: HTMLElement | null) => void;   // ref callback; 'none' registers without an element
export function useCallDockTarget(): { el: HTMLElement | null; variant: CallDockVariant } | null;   // top of the slot stack
export function useCallDockMode(variant: CallDockVariant): [CallDockMode, (m: CallDockMode) => void];
export function useCallMuteHotkey(enabled: boolean, toggle: () => void): void;
export function useSuppressCallHotkey(): void;
// lib/utils/call/dock.ts (pure)
export function resolveDockMode(variant: CallDockVariant, stored: Partial<Record<CallDockVariant, CallDockMode>>, isPhone: boolean): CallDockMode;
export function pickSpeaker<T extends { id: string; lastSpokeAt: number }>(list: T[], now: number, fadeMs: number): T | null;
```
- [ ] Controller: `join` grabs the mic synchronously (D6), awaits `ready`, then `getCallToken`; on 409/403/503 → status `idle`, release the mic track, toast via returned error key (403 `planFeature` already dispatches the upsell through `handleApiError`). `leave` stops the mic track, clears `room`. Leaves on `useActiveSession` id change/null (D5). Unmount (leaving the campaign) → leave.
- [ ] Slot registry: module-level stack + `useSyncExternalStore`; push on ref attach / mount, remove on detach/unmount; last registered wins.
- [ ] Defaults in `resolveDockMode`: phone → `collapsed`; stored value wins; else `battle`/`showStage` → `speaker`, `showConsole` → `strip`, `page` → `collapsed`, `none` → `collapsed`.
- [ ] `useCallMuteHotkey`: `keydown` on window, `e.code === CALL_MUTE_KEY`, skip on `shortcutBlocked(e)`, `e.repeat`, or suppression counter > 0.
- Tests: route — non-member 403/404, demo 403, no env 503, 429 after the limit, **no active session 409**, free plan 403 `errors.planFeature` with `feature: 'callVoice'`, hero → `video: false`, legend → `video: true`, plan read for the campaign's DM not the caller (`getCampaignPlan` called with campaignId), response has no secret; controller — join calls `getUserMedia` before awaiting `ready`, token fetched after `ready` resolves, mic denied → still joins with `micTrack: null` and toast key `call.micBlocked`, 409 → back to idle and mic stopped, session id → null while connected → leave; auto-leave — alone 5 min (fake timers) fires `'alone'`, another participant resets, 30 min without speech fires `'silence'`; dock — `resolveDockMode` table; slot stack last-wins and pops on unmount; hotkey — fires on `M`, not in an `<input>`, not with Ctrl, not while suppressed; `pickSpeaker` fades after 3 s.
- **Bundle-split guard** `lib/__tests__/call-bundle-split.test.ts`: read sources of `components/call/*.tsx` (top level), `lib/hooks/call/*.ts`, `components/sessions/*.tsx`, `app/(app)/campaigns/[id]/layout.tsx` → none contains `from 'livekit` or `from '@livekit`; `components/call/CallHost.tsx` imports `room/CallRoom` only via `dynamic(`. Add it to `RATCHET_TESTS` only if that list is where repo-wide guards must live (check `vitest.projects.ts`).

### Batch 1 — controller checks
- `pnpm install --frozen-lockfile` (lockfile in sync), `git diff --stat pnpm-lock.yaml`.
- `pnpm test:related lib/constants/plans.ts lib/utils/billing/plan-display.ts lib/security/csp.ts next.config.ts lib/server/call/livekit.ts lib/server/call/availability.ts lib/server/call/handlers.ts lib/server/sessions/service.ts lib/server/sessions/handlers.ts lib/hooks/call/index.ts lib/utils/call/dock.ts` + `pnpm test:run lib/__tests__/call-bundle-split.test.ts lib/__tests__/security-headers.test.ts`.
- `pnpm exec eslint --fix` on the touched files (per folder: `lib/server/call`, `lib/hooks/call`, `lib/utils/call`, `lib/server/sessions`, `app/api/campaigns/[id]/call`).
- `pnpm exec tsc --noEmit` (alone, no other heavy job), `pnpm cycles`.
- Grep: no `LIVEKIT_API_SECRET` outside `lib/server/call/livekit.ts`, `.env.example`, tests.

---

## Batch 2 (one Sonnet dispatch): B3 + B4 core — provider/host, LiveKit room, floating dock, phone sheet, session coupling

### Task 4: CallProvider, CallHost, CallRoom, session coupling

**Files:** create `components/call/{CallProvider.tsx,CallHost.tsx,CallToolTile.tsx,CallDockFrame.tsx,CallJoinPill.tsx}`, `components/call/room/{CallRoom.tsx,CallDock.tsx,CallTiles.tsx,CallTile.tsx,CallMenu.tsx}`, `lib/hooks/call/room/{index.ts,room-options.ts,use-call-room.ts,use-call-tiles.ts}`, `messages/{uk,en}/call.json`; modify `app/(app)/campaigns/[id]/layout.tsx`, `lib/i18n/core-namespaces.ts`, `lib/i18n/route-scopes.ts` (D8), `components/sessions/{GameSessionButton.tsx,GameSessionHost.tsx,SessionLiveNotice.tsx}`, `lib/hooks/sessions/{use-session-idle-watch.ts,use-session-live-notice.ts}`; tests `components/call/__tests__/*.test.tsx`, `lib/hooks/call/room/__tests__/*.test.tsx`, extend `components/sessions/__tests__/*`, `lib/hooks/sessions/__tests__/use-session-idle-watch.test.tsx`.

- [ ] Layout: for `!isCopy && member`, wrap the page content **and** `GameSessionHost` in `<CallProvider campaignId isDM>`; render `<CallHost />` once inside it (above page level → survives client navigation; unmount on leaving the campaign = disconnect).
- [ ] `CallProvider({ campaignId, isDM, children })`: `useActiveSession` for `availability` + session id, `useCallController`, `useCallAutoLeave` (toast `call.leftAlone` / `call.leftSilence`), `useCallMuteHotkey(status === 'connected', controls.toggleMic)`; provides both contexts; prefetches `room/CallRoom` when a session is active and `availability.voice`.
- [ ] `CallHost`: `room` non-null → dynamic `CallRoom`; otherwise, when a session is active and `availability.configured`, `CallDockFrame` with `CallJoinPill` (join / locked).
- [ ] `use-call-room.ts`: `new Room(roomOptions)`, `connect(url, token)`, publish the pre-grabbed mic track (`Track.Source.Microphone`), `setCameraEnabled` only when `video`; maps `RoomEvent.{ParticipantConnected,ParticipantDisconnected,ActiveSpeakersChanged,TrackMuted,TrackUnmuted,Disconnected,Reconnecting,Reconnected}` → `bridge.setPresence`/`onDisconnected` (`ROOM_DELETED`/`PARTICIPANT_REMOVED` → `'sessionEnded'`); registers `toggleMic`/`toggleCamera`; disconnects on unmount.
- [ ] `room-options.ts`: `adaptiveStream: true`, `dynacast: true`, `videoCaptureDefaults.resolution` = `CALL_VIDEO` (320×180@15), `publishDefaults: { simulcast: false, videoCodec: 'vp8', videoEncoding: { maxBitrate: 150_000, maxFramerate: 15 } }`; SDK audio defaults, no Krisp.
- [ ] `CallRoom`: `RoomContext.Provider` (components-react) + `RoomAudioRenderer` + `useAudioPlayback` → when `!canPlayAudio` an "Enable sound" `HudButton` (`room.startAudio()` on click) + `CallDock`.
- [ ] `use-call-tiles.ts`: `useParticipants` + `useTracks([Camera])` + speaking → `CallTileView[]` (`{ id, name, isLocal, speaking, micMuted, cameraTrack | null, lastSpokeAt }`), max `CALL_MAX_TILES`.
- [ ] Session coupling: `GameSessionButton` start click → `const started = start.mutateAsync(); if (call.availability?.voice) call.join({ ready: started })`; active state renders `CallToolTile` next to the pill (DM can rejoin). `SessionLiveNotice`: "Session started" toast gets action `call.join` (calls `join()` — the click is the gesture) when `availability.voice`; its "Session live" pill hides when the call pill is shown (no double pill).
- [ ] `useSessionIdleWatch(campaignId, session, { callParticipants })`: `callParticipants > 0` → `touch()` each tick; `DmSessionWatch` passes `useCallPresence().participants`.
- [ ] `call.json` (uk+en), keys: `tile.{label,hint}`, `join`, `joining`, `leave`, `locked.{dm,player}`, `voiceLocked.dm`, `cameraLocked.{dm,player}`, `mic.{on,off}`, `camera.{on,off}`, `mode.{collapsed,speaker,strip}`, `devices.{title,mic,camera,speaker}`, `enableSound`, `micBlocked`, `leftAlone`, `leftSilence`, `reconnecting`, `participants` (`{count, plural, …}`), `speaking`, `muted`, `sheet.title`. en examples: "Join call", "The DM needs the Hero plan for voice calls", "Cameras need the DM's Legend plan", "You left the call: nobody else was there for 5 minutes", "Enable sound"; uk: "Приєднатися до дзвінка", "Для голосового дзвінка майстру потрібен план Hero", "Камери — з планом Legend у майстра", "Ви вийшли з дзвінка: 5 хвилин нікого не було", "Увімкнути звук".
- Tests (happy-dom, `@livekit/components-react` and `livekit-client` mocked): host renders nothing when `!configured`; join pill when a session is active; locked pill for DM dispatches `PLAN_UPSELL_EVENT` with the `voiceLocked.dm` text, player sees no pill; `CallRoom` mounted only after `join`; session id → null disconnects (`room.disconnect` called); `Disconnected(ROOM_DELETED)` → status idle, no error toast; mic track published once; "Enable sound" shown when playback is blocked and calls `startAudio`; button start → `join` called with `ready` in the same click; player toast action joins; idle watch with `callParticipants: 2` never calls end after 20 fake minutes.

### Task 5: floating dock, modes, tool tile + menu, phone sheet, locked camera

**Files:** `components/call/{CallToolTile.tsx,CallDockFrame.tsx}`, `components/call/room/{CallDock.tsx,CallTiles.tsx,CallTile.tsx,CallMenu.tsx}`, `components/call/call-dock.css` (if Tailwind can't express it); tests `components/call/__tests__/{CallDock,CallToolTile}.test.tsx`.

- [ ] `CallToolTile({ variant })` (LiveKit-free, reads both contexts): `HudToolTile` phone icon, tooltip `call.tile.hint` with `kbd` `M`, neutral ring while anyone speaks, participant count; click → `CallMenu` via `HudFormMenu` (mode radio for the current variant, mic, camera, devices `select`s, leave) or, on phones, opens the sheet.
- [ ] `CallDock` (in `CallRoom`): target = `useCallDockTarget()`; no target → floating frame bottom-right `fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40`, sets `--call-dock-h` on `document.documentElement` so `ToastHost` stacks above it (`bottom: calc(1rem + var(--call-dock-h, 0px))`, small change in `components/common/shell/ToastHost.tsx`); target with element → `createPortal` into it; variant `none` → no tiles.
- [ ] Modes: `collapsed` → pill only (count, mic state, ring), **no `<video>`**; `speaker` → one tile of `pickSpeaker` (fades out after `CALL_SPEAKER_FADE_MS`); `strip` → up to 6 tiles 160×90. Camera-off tile = avatar initial + name; speaking = neutral light ring; muted = `MicOff` icon. Tiles render ≤ 180p.
- [ ] Phone (`useIsMobile()`): always collapsed pill above the safe area; tap → `ResponsiveDialog` sheet with 2 columns of 160×90 (≤ 6) + `[mic][cam][leave]`; closing the sheet unmounts every `<video>`.
- [ ] Camera lock (`video: false`): DM click → `PLAN_UPSELL_EVENT` with `call.cameraLocked.dm`; player → disabled button with tooltip `call.cameraLocked.player`, no link.
- Tests: `collapsed` renders zero `video` elements; `speaker` exactly one tile; `strip` caps at 6; no slot → floating frame; slot registered → portal into it, unregistered → back to floating; `none` slot → no tiles; phone sheet closed → no `<video>`, open → tiles; locked camera DM → upsell event, player → hint and no event; `M` toggles mic while connected and not while typing.

### Batch 2 — controller checks
- `pnpm test:related components/call/CallProvider.tsx components/call/CallHost.tsx components/call/room/CallRoom.tsx components/call/room/CallDock.tsx lib/hooks/call/index.ts lib/hooks/call/room/index.ts components/sessions/GameSessionButton.tsx components/sessions/SessionLiveNotice.tsx lib/hooks/sessions/use-session-idle-watch.ts lib/i18n/route-scopes.ts` + `pnpm test:run lib/i18n/__tests__/scope-size.test.ts lib/__tests__/call-bundle-split.test.ts`.
- `pnpm exec eslint --fix components/call components/sessions lib/hooks/call lib/hooks/sessions "app/(app)/campaigns/[id]/layout.tsx"`; `pnpm test:ratchets` subset for ui-layers/ui-scale/i18n if touched (`pnpm exec vitest run lib/__tests__/ui-layers.test.ts`).
- `pnpm exec tsc --noEmit`, `pnpm cycles`.
- `pnpm build` once (not `dev`) to confirm `room/CallRoom` is a separate chunk (`.next` chunk containing `livekit` not referenced by the layout's First Load JS); record the layout First Load delta.

---

## Batch 3 (one Sonnet dispatch): B4 surfaces + B5 — battle, show console, show stage, onboarding, docs

### Task 6: dock slots in battle and show

**Files:** `lib/hooks/battle/scene/useHudVisibility.ts` (`HudBlockKey` += `'call'`), `messages/{uk,en}/battle.json` (`hudBlocks.call`), `components/battle/scene/layout/{SceneShared.tsx,DesktopBattleLayout.tsx,MobileBattleLayout.tsx}`, `components/show/stage/rail/ShowControlRail.tsx`, the DM stage corner strip (`[H][P][⛶]`, under `components/show/stage/`), `components/show/stage/chrome/PlayerStageChrome.tsx`, show deck editor canvas owner (`components/show/editor/canvas/*` → `useSuppressCallHotkey()`), `messages/{uk,en}/show.json` (rail tab label); tests next to each surface's existing `__tests__`.

- [ ] Battle desktop: `CallToolTile variant="battle"` in `SceneTopButtons` (only when the call is available); a `HudBlock block="call" edge="right"` under the top buttons, right offset `calc(0.75rem + var(--hud-dm-w) + var(--hud-dock-side-w))` like the action column, holding the `battle` slot (`speaker` 128×72, `strip` ≤ 4 stacked). `H` hides it with the HUD.
- [ ] Battle phone (390 px): tile only in the top buttons; `useCallDockSlot('none')` while the battle is mounted; tap → sheet.
- [ ] Show DM console: 📞 tile in the stage corner strip; `HudTabs` in `ShowControlRail` gets a **Call** tab (World map · Music · Sounds · Call) whose panel is the `showConsole` slot (2 columns of 160×90). `clean` mode or fullscreen → `useCallDockSlot('none')` (tile only).
- [ ] Show player stage (incl. fullscreen/immersive): tile in the left corner strip after `[Exit | audio]`; `showStage` slot under it (speaker 128×72, fades after 3 s; `collapsed` = audio only). Check `:root:fullscreen` keeps the fixed slot visible; if not, portal target is inside the fullscreen element.
- [ ] Show deck editor: `useSuppressCallHotkey()` (D9).
- Tests: battle `call` block hides on `H` (extend the existing HudBlock/useHudVisibility test); battle renders `CallToolTile` only when `availability.configured`; show rail has the Call tab only when the call is available; `clean` registers `none`; player stage renders the tile in the corner strip; `M` in the deck editor toggles animate, not the mic.

### Task 7: onboarding, help, docs, status

**Files:** `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, `lib/onboarding/help/{dm,player}.ts` + `messages/{uk,en}/help.json`, `docs/architecture/call.md` (new, Ukrainian like neighbours), `docs/architecture/README.md`, `docs/architecture/{billing,sessions,platform,ui-layers}.md`, `docs/STATUS.md`.

- [ ] whats-new `{ id: '2026-12-18-campaign-call', date: '2026-12-18', audience: 'all', href: '/help/campaign-call' }` + `whatsNew.2026-12-18-campaign-call.{title,body}` in both locales (follow the existing key shape).
- [ ] Help article `campaign-call` (audience `all`; sections: join and leave, mic/camera and `M`, dock modes per screen, plans: voice Hero+, cameras Legend); add a short "Call" paragraph + link to `dm-game-session` (call lives only during a session, ends with it).
- [ ] `call.md`: provider + self-host trigger (first invoice > $50), env (`LIVEKIT_URL` build-time for CSP), room per session `session-<id>`, token grants/TTL/rate limit, gating, end → `deleteRoom`, presence in idle (D4), bundle split (D3), dock slots/modes, hotkey, residual (stale token ≤ 10 min can re-create a deleted room; empty-timeout bounded), "Later" list incl. Part C.
- [ ] `billing.md`: `callVoice`/`callVideo` rows and the server gates (token route, `canPublishSources`). `sessions.md`: idle includes call presence; end closes the room. `platform.md`: CSP `connect-src` LiveKit origins, `Permissions-Policy camera/microphone=(self)`. `ui-layers.md`: call dock slots (`useCallDockSlot`, variants, `none`). README index link to `call.md`.
- [ ] `docs/STATUS.md`: Part B state, open live checks, owner prerequisites (Vercel env, LiveKit usage alert at ~70% of Ship).
- Tests: existing i18n parity/whats-new/help tests cover the new keys (no new test files); `pnpm test:run lib/onboarding` after.

### Batch 3 — controller checks
- `pnpm test:related lib/hooks/battle/scene/useHudVisibility.ts components/battle/scene/layout/SceneShared.tsx components/battle/scene/layout/DesktopBattleLayout.tsx components/show/stage/rail/ShowControlRail.tsx components/show/stage/chrome/PlayerStageChrome.tsx lib/onboarding/whats-new.ts lib/onboarding/help/dm.ts lib/onboarding/help/player.ts`.
- `pnpm exec eslint --fix components/battle/scene/layout components/show/stage components/show/editor/canvas lib/onboarding lib/hooks/battle/scene`.
- `pnpm exec tsc --noEmit`, `pnpm cycles`.

---

## End of branch (controller)
- `/simplify` (1–2 agents) on `git diff feat/game-session...HEAD`; final Opus review; one fix wave; full `pnpm test:run` once (no parallel heavy jobs).
- Live check per spec "Verification → Part B" with `next build && next start` (not dev), two profiles + a phone on LAN: start → DM auto-joins (one mic prompt), player joins from the toast; no CSP/Permissions-Policy console errors; battle ↔ show ↔ scenario keeps the call; dock placements desktop + 390 px; end session → everyone disconnected within seconds (LiveKit dashboard: room gone); token without a session → 409 (curl); `BILLING_MODE=on` + grants: Free no call, Hero voice only (camera publish rejected), Legend cameras; `off` → all open; alone 5 min → auto-leave; people talking > 15 min without actions → session stays.
- Then: re-check the Part A fixes (`4f83ca68a`) in the browser, merge `feat/game-session` + `feat/campaign-call` to local `main` via a temp worktree, archive both plans to `docs/archive/superpowers/`. Push only on the owner's "так".

## Open questions for the owner
- Q1. LiveKit Cloud: can room auto-create be disabled for the project? If yes, a stale token (≤ 10 min) cannot re-create a deleted room; otherwise the residual stays (bounded by empty timeout).
- Q2. D2 drops `openCallRoom` (spec B1) — OK to rely on Cloud defaults?
- Q3. `LIVEKIT_*` in Vercel Preview + Production before the first preview push (CSP reads `LIVEKIT_URL` at build).
