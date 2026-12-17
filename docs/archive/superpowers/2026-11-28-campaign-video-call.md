# Game session + campaign call (voice, cameras) — implementation plan

Research and decisions: `docs/superpowers/research/2026-11-28-campaign-video-call.md`.

**Decisions (owner)**
- Provider: LiveKit Cloud now; self-hosted LiveKit later with the same code (only URL and keys change). (2026-11-28)
- Joining is explicit, one click. Mic is on after join. Camera is off; each user turns it on. (2026-11-28)
- Members only (DM + players of the campaign). Demo copies: no call, no session button. (2026-11-28)
- **Voice (`callVoice`) from Hero upward; cameras (`callVideo`) Legend only.** The DM's plan for the campaign decides (`getCampaignPlan`). (2026-12-17, A)
- `BILLING_MODE=off`: everything open (`OPEN_FEATURES` true for both). Spend is capped by the LiveKit plan, not code. (2026-12-17, B)
- **Move to self-hosted LiveKit as soon as a monthly Cloud invoice exceeds $50**, i.e. any overage beyond the Ship base. (2026-12-17, C)
- **Legend price → €24.99/month, €249/year** to cover cameras. (2026-12-17, D)
- **"Start game session" button** for the DM on the campaign dashboard. The call room exists **only while a session is active**. A session is a row of the existing `world_sessions` table (no new table). At the end a **deterministic summary** is always built and stored; an **AI retelling** is optional. (2026-12-17, E)

**Prerequisites (owner):** a LiveKit Cloud project; `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` in `.env.local` and Vercel (Preview + Production). `LIVEKIT_URL` must exist at build time (the CSP is built from it). Part A needs none of this.

**Branches:** Part P and Part A can ship without LiveKit. Part B needs Part A (the room hangs off the session). Part C is later. Worktree `../dnd-tracker-call`, branches `feat/game-session` (P+A), `feat/campaign-call` (B), `feat/token-cams` (C). Agents write tests but don't run them; one full run per part.

## Reuse
- **Sessions:** `world_sessions` + `WorldSession` model/type, `session-store.ts` (`startSession`, `activeSessionId`, `toWorldSession`, `listSessions`), and the **existing partial unique index `world_sessions_one_active`** (`campaignId WHERE endedAt IS NULL`) — one active session per campaign is already enforced by the DB; `WORLD_SESSION_CONFLICT` covers the race. `trail-handlers.ts` already attaches travel to `activeSessionId`, so the button-started session is automatically the trail's session.
- **API:** `withDM`, `requireCampaignAccess`, `requireNonDemoDM`, `loadOwned`, `parseBody`, `errorResponse` (`lib/utils/api`), `checkRateLimit`, `isDemoCopy`, `getTranslator` (session default name in the DM's locale).
- **Realtime:** `publishToUsers` + per-user `notifyChannelName` (already subscribed in every campaign page via `NotificationsSync`), `publishWorldChanged`. No new channel.
- **Billing:** `getCampaignPlan`, `assertFeature`, `hasFeature`, `PLAN_UPSELL_EVENT` + mounted `PlanUpsellListener`; `scripts/billing/setup-stripe.ts` (idempotent price sync with `transfer_lookup_key`).
- **Summary sources:** `describeCharacterLog` (`lib/utils/characters/resources/describe-log.ts`), the `jsonb_path_query_array` pattern of `readLastScene` (`lib/server/campaigns/dashboard.ts`) for played scene sections without loading content, `battle_result` character logs written on battle completion.
- **AI:** `aiGuard` (config → DM → `aiAssistant`), `loadApiKey` (DM's BYOK key), `guarded()`.
- **UI:** `HudToolTile` (icon + tooltip + hotkey), `HudIconButton`, `HudFormMenu`, `HudPill`, `HudTabs`, `HudPanel`, `HudBlock`/`useHudVisibility` (battle `H`), `SceneTopButtons`, `PlayerStageChrome`, `ShowControlRail` tabs, `useToasts`/`ToastHost`, `useIsMobile`, `useNotify`, `createStorageFlag`, `Portrait` (battle tokens are DOM).
- **i18n:** new namespaces `session` and `call` in `CAMPAIGN_NAMESPACES`.
- New because nothing fits: the summary builder, the session service on top of the store, the call host/dock (no generic draggable panel or video-tile component exists).

---

## Part P — Legend price (0.5 d code + owner Stripe run)

- `PLAN_PRICES.legend` (keep EUR = USD nominal, PLN ≈ ×4.2 as today):
  - month `{ eur: 2499, usd: 2499, pln: 10499 }`; year `{ eur: 24900, usd: 24900, pln: 104900 }`.
- **Bug to fix first (blocker for any price change):** `setup-stripe.ts` creates a new price with `transfer_lookup_key: true` and deactivates the old one; the old price then has **no** `lookup_key`, but `syncSubscription` maps the plan only by `price.lookup_key` → every webhook for a grandfathered subscriber logs "unknown price" and is dropped, so the row expires to Free at `currentPeriodEnd`. Fix: `setup-stripe.ts` sets `metadata: { planId, interval }` on new prices and backfills it on existing ones; `syncSubscription` falls back to `price.metadata` (then `product.metadata.planId` + `recurring.interval`) when `lookup_key` is null.
- No subscribers exist yet (owner, 2026-12-17), so no grandfathering or migration script; the metadata fallback still ships so later price changes are safe.
- Displayed prices come from `PLAN_PRICES` via `plan-display.ts`; no price literals in `messages/*` or `app/**` (checked). Check the marketing site (`cms`, separate repo) pricing page.
- `docs/architecture/billing.md`: fix the stale table (€5.99/€11.99 → Hero €11.99 · 119, Legend €24.99 · 249), add the voice/camera rows and the metadata fallback.
- Tests: `plan-display` (Legend shows 24.99 / 249 in each currency); `sync.test.ts` — price without lookup_key but with metadata → correct tier; neither → warn and skip (existing).
- Owner: rerun `setup-stripe.ts` in sandbox, then live, before `BILLING_MODE=on`.

---

## Part A — Game session + summary (no LiveKit)

### A1. Migration + session service (1 d)
Expand-only migration `game_sessions`:
- `world_sessions` += `summary Json?` (built once at end), `startState Json?` (snapshot at start, see A2), `endReason TEXT?` (`'dm' | 'auto' | 'replaced'`), `startedById TEXT?` (FK users, `SetNull`).
- `character_logs`, `inventory_log`: `CREATE INDEX (campaignId, createdAt)` — today they only have `(campaignId)` and `(characterId, createdAt)`; the window query needs the composite. `world_travel_log` already has `(campaignId, createdAt)`.
- No table rename. The Prisma model stays `WorldSession` (map `world_sessions`); `docs/architecture/world-map.md` documents that it is the campaign's game session. A rename would touch ~15 files and the demo seed for nothing.

`lib/server/sessions/` (domain service on top of `world/session-store.ts`):
- `startGameSession(campaignId, { name?, description?, color?, byUserId }): Promise<WorldSession>` — name defaults to `session.defaultName` ("Session {n}") translated at the route boundary; if a session is active it is ended first through `endGameSession(..., 'replaced')` (today `startSession` silently sets `endedAt`; that path must now build the summary). Writes `startState`.
- `endGameSession(campaignId, sessionId, reason): Promise<WorldSession>` — idempotent (already ended → return as is); `endedAt = now` (auto: see A4); loads sources (A2), builds and stores `summary`; then `after()`: `publishSessionChanged`, `publishWorldChanged`, and in Part B `closeCallRoom`.
- `getActiveSession(campaignId)` — also applies the lazy auto-end (A4).
- `world/session-handlers.ts`: `POST` start and `PATCH { end: true }` delegate to the service; the world `SessionsPanel` keeps working unchanged and shows the same row.
- `publishSessionChanged(campaignId, payload)` → `publishToUsers(memberIds, SESSION_CHANGED_EVENT, { campaignId, sessionId, active })`; `SESSION_CHANGED_EVENT = 'session-changed'` in `lib/pusher/channels.ts`.

Routes (`app/api/campaigns/[id]/sessions/`, thin, Zod):
- `GET active` (members) → `{ session: { id, name, startedAt } | null, call: { configured, voice, video } }` — the UI decides "join" vs "locked" without a 403 round trip. `call.*` is all false until Part B.
- `POST` (DM, non-demo, rate-limited) → start; `POST [sessionId]/end` (DM) → end; `GET [sessionId]` (DM) → session + summary.
- `api-errors`: `SESSION_NOT_ACTIVE` (`errors.sessionNotActive`, 409) — used by the call token too.

Types `types/sessions.ts`: `GameSessionView`, `SessionSummary`, `SessionHeadline`. Client: `lib/api/sessions.ts`, `lib/hooks/sessions/` (`sessionKeys`, `useActiveSession`, `useStartSession`, `useEndSession`, `useSessionSummary`, `useSessionChangedSync` — invalidates on the Pusher event).

Demo: the seed creates an active session in demo copies; the dashboard button is hidden for demo copies (`isDemoCopy`), the world panel keeps the seeded row. Check the seed's travel rows still attach.

Tests: start twice → previous ended with `endReason: 'replaced'` and a summary; concurrent start → 409 `WORLD_SESSION_CONFLICT`; end is idempotent; end on another campaign's session → 404; player → 403 on start/end, 200 on `GET active`; world `PATCH end` produces a summary; demo copy → 403.

### A2. Summary: loader + pure builder (1.5 d)
`lib/utils/sessions/summary.ts`: `buildSessionSummary(sources: SessionSources, window: { start: Date; end: Date }): SessionSummary` — pure, returns data (names as stored, labels as i18n keys), never text.

```ts
type SessionSummary = {
  v: 1; durationMin: number;
  headline: SessionHeadline; // counts for the dashboard card
  battles: { id; name; outcome: 'victory'|'defeat'|'unfinished'; rounds; downed: string[]; crits: number }[];
  heroes: { characterId; name; levelUps: number; logKeys: LogLine[]; loot: { name; qty }[] }[];
  travel: { legs: number; rests: number; places: string[] };
  quests: { completed: string[]; objectivesDone: string[]; dmOnly: boolean }[];
  scenes: { id; title; chapters: string[] }[];
  ai?: { text: string; model: string; at: string };
};
```

Server loader `lib/server/sessions/summary-sources.ts` — one query per source, `select` only the listed fields, all filtered by `campaignId` + window:

| Source | Timestamp / index | Query | Note |
|---|---|---|---|
| Battles | `battle_scenes.startedAt/completedAt`, index `(campaignId)` | scenes with `ownerUserId IS NULL` overlapping the window: `id, name, status, currentRound` | personal copies excluded |
| Battle events | `battle_events.createdAt`, unique `(battleId, seq)` | `battleId IN (…)`, `createdAt` in window, only crit/downed event types (implementer lists them from the log codec), `select type, targets, hpChanges` — not `details` | the biggest source; never load `details`/`resultText` |
| Heroes' results | `character_logs.createdAt`, new `(campaignId, createdAt)` | `characterId, kind, data` | `battle_result` gives outcome per hero; level-ups; `describeCharacterLog` renders |
| Loot | `inventory_log.createdAt`, new `(campaignId, createdAt)` | `characterId, kind, delta` | |
| Travel | `world_travel_log`: `sessionId` or `(campaignId, createdAt)` | `kind, rest, toMarkerId` + marker names | already linked by `sessionId` |
| Quests | **no usable timestamps**: `quests.updatedAt` changes on any edit, `quest_objectives` has none | diff `startState.quests` (`{ id, status, doneObjectiveIds }`) against the current state | snapshot taken at start; hidden quests/objectives flagged `dmOnly` |
| Scenes | `scenario_pages.playedAt` (page only); section `played` flags have **no time** | pages with `playedAt` in window + diff of `startState.playedSections` (ids via `jsonb_path_query_array`, no content loaded) | |
| Show slides | **not available**: `campaign_shows` is one row per campaign with the current slide only, no history | — | Not included (owner, 2026-12-17) |

- `startState` = `{ quests, playedSections }`, a few KB. Taken at session start in the same transaction.
- Egress: the summary is built once at end and stored (≤ ~20 KB cap: lists truncated with a `more` count). The dashboard reads one row's `summary->'headline'` only. No refetch loops: the session view invalidates on the Pusher event.
- Tests (pure builder, fixtures): window boundaries inclusive/exclusive; a battle that started before the session counts, one completed before does not; quest diff (completed, new objective done, hidden → `dmOnly`); scenes diff; truncation; empty session → zero headline.

### A3. UI: start/end button, player notice, last session, detail (1.5 d)
- `components/sessions/GameSessionButton.tsx` in `DashboardHero`'s `dashboard-hero-actions`, DM only, not template, not demo copy:
  - idle → primary "Start game session";
  - active → `HudPill` "Session live · 1:23" + "End session" (confirm dialog) + (Part B) the call tile.
  - Start = one click: `useStartSession` → on success (Part B) `call.join()`; the click is the mic gesture (see B3).
- Players: `SessionLiveNotice` inside the call host (mounted in the campaign layout, so it works on any campaign page): on `session-changed { active: true }` and on load when `useActiveSession` returns a session → toast via `useToasts` "Session started" (+ "Join call" button when `call.voice`). A small "Session live" pill stays until joined or dismissed. No `PlayerNotification` row: ephemeral, no DB writes.
- `CampaignRecentSession`: `DmDashboardData` += `lastGameSession: { id, name, startedAt, endedAt, headline } | null` (one narrow query in `readDmDashboard`). Card shows the last ended session (date, duration, 3–4 headline counters, link) and keeps the existing "last chapter / next chapter" line from `latestSession` (scene). Nothing ended yet → current behaviour.
- Detail page `app/(app)/campaigns/[id]/dm/sessions/[sessionId]/page.tsx` → `SessionSummaryView` (sections: battles, heroes, loot, travel, quests, scenes, AI retelling). World `SessionsPanel` rows link to it.
- Tests (happy-dom): button states; end asks to confirm; player toast appears on the event and on load with an active session; no "Join call" when `call.voice` false; card falls back to the scene when no session ended.

### A4. Idle auto-end (0.5 d)
Owner (2026-12-17): a session with no activity auto-ends after **15 min**.
- `SESSION_IDLE_MINUTES = 15` in `lib/constants/sessions.ts`.
- **Idle** = no new rows in any summary source (A2) **and** no participants in the call room (Part B) for 15 min, so a group just talking is not cut off. `lastActivityAt` = max(`createdAt` across sources, last call presence seen).
- Detection, cheapest first:
  - Client: while a session is active, the DM's `GameSessionHost` (layout) checks every minute against local activity signals (session-changed / battle / world Pusher events already received, call participant count) and calls `POST …/sessions/[sessionId]/end { reason: 'idle' }`; the server re-verifies idleness with one narrow `max(createdAt)` query per source before ending (rejects with 409 if not idle).
  - Lazy: `getActiveSession` (dashboard, token, world trail) applies the same rule.
  - Fallback: daily cron `app/api/cron/sessions-auto-end` (same auth as `assistant-cleanup`; add to `vercel.json`) for campaigns nobody opens.
  - Part B: LiveKit room `emptyTimeout` = 15 min, and call presence comes from the room participant list (`RoomServiceClient.listParticipants`) only in the server re-check, not polled.
- `endReason: 'idle'`, `endedAt = lastActivityAt` (not now), so the summary window and duration are honest.
- Applies to world-panel sessions too (they are the same rows); the world panel shows "ended automatically".
- Tests: pure `isSessionIdle(lastActivityAt, now)`; server re-check rejects when a battle event is newer than 15 min; lazy end on read; cron route auth.

### A5. Optional AI retelling (0.75 d)
- `POST /sessions/[sessionId]/retell` behind `aiGuard` (→ `aiAssistant`, Hero+; open with billing off), runs on the DM's BYOK key (`loadApiKey`); the key never leaves the server and is never logged. Input = the stored `summary` only (no raw logs), plus the campaign's standing instructions; output text stored in `summary.ai`, re-run replaces it. Not a scenario change, so no `ai_proposals`.
- Not an `AI_TOOLS` entry in MVP (could be one later for MCP).
- Tests: no key → existing AI error; free plan with billing on → 403 `planFeature`; the prompt contains only summary fields.

### A6. i18n, onboarding, docs (0.5 d)
- `messages/{uk,en}/session.json` (button, states, summary section labels, `defaultName`), `errors.json` (`sessionNotActive`). Summary labels are keys rendered at the boundary.
- `lib/onboarding/whats-new.ts` entry `gameSession` + `whatsNew.gameSession.*` in both locales; a help article for the session summary page.
- Docs: `docs/architecture/world-map.md` (sessions = game sessions), new `docs/architecture/sessions.md` (service, summary, sources, auto-end) linked from the README, `docs/STATUS.md`.

---

## Part B — Campaign call

### B1. Plan features, security headers, token endpoint (1 d)
**Plan features** (`lib/constants/plans.ts`):
- `PLAN_FEATURE_KEYS` += `'callVoice'`, `'callVideo'`; `PLAN_FEATURES`: `callVoice` hero + legend, `callVideo` legend; `OPEN_FEATURES`: both true.
- `plan-display.ts`: both rows in the `game` section of `COMPARE_SECTIONS`; `messages/{uk,en}/billing.json` perks and compare rows; `errors.json` two `planFeature` branches.

**Security headers** (blockers):
- `next.config.ts`: `PERMISSIONS_POLICY` `camera=(), microphone=()` → `camera=(self), microphone=(self)`.
- `lib/security/csp.ts`: `callOrigins()` adds `https://<host> wss://<host>` from `LIVEKIT_URL` (plus `*.livekit.cloud` for Cloud failover) to `connect-src`, `''` when unset.

**Server** `lib/server/call/livekit.ts`:
- `isCallConfigured()`, `callRoomName(sessionId)` = `session-<sessionId>` (a new room per session: tokens of an ended session never reach the next one).
- `createCallToken({ sessionId, userId, name, isDM, video })` — `roomJoin`, `canSubscribe`, `canPublish`, `canPublishData: false`, `canUpdateOwnMetadata: false`, `canPublishSources: video ? [MICROPHONE, CAMERA] : [MICROPHONE]`; TTL 10 min; identity = `userId`; metadata `{ role }`.
- `openCallRoom(sessionId)` on session start (in `after()`, only when configured and the plan has `callVoice`): `RoomServiceClient.createRoom({ emptyTimeout: 300, departureTimeout: 60 })`.
- `closeCallRoom(sessionId)` from `endGameSession`: `deleteRoom` — the server disconnects everyone at once, even tabs that missed Pusher; errors logged without the secret, never thrown. The Pusher `session-changed { active: false }` only updates the UI ("Session ended" toast). Chosen over client-only disconnect because a stale tab would keep billing minutes.
- Residual: LiveKit auto-creates a room on join, so a token minted ≤ 10 min before the end could re-create the dead room; it is empty-timeout bounded and costs ≤ 10 min of one user. Check whether Cloud lets us disable auto-create.

**Route** `POST app/api/campaigns/[id]/call/token`:
1. `requireCampaignAccess`; demo copy → 403. 2. Rate limit (20/10 min/user). 3. Not configured → 503 `CALL_NOT_CONFIGURED`. 4. `getActiveSession` → none → 409 `SESSION_NOT_ACTIVE`. 5. `plan = getCampaignPlan(id)`; `assertFeature(plan, 'callVoice')`; `video = hasFeature(plan, 'callVideo')`. 6. `{ token, url, video, sessionId }`.
- `GET sessions/active` now fills `call: { configured, voice, video }`.

**Tests:** non-member 403/404; demo 403; no env 503; 429; **no active session → 409**; room name = `session-<activeId>`; plan free → 403 `planFeature` `callVoice`; hero → sources exactly `['microphone']`, `video: false`; legend → camera, `video: true`; never `screen_share`; plan read for the campaign, not the caller; `resolveAccess` mode `off` → both true, `on` + hero → `callVoice` true / `callVideo` false; headers test (`camera=(self)`, `connect-src` with/without `LIVEKIT_URL`); `endGameSession` calls `deleteRoom` once and survives its failure.

### B2. Client API + hooks (0.5 d)
- Deps: `livekit-server-sdk`, `livekit-client`, `@livekit/components-react` (hooks + `RoomAudioRenderer` only; no styles package, no prefabs). Lockfile in sync.
- `types/call.ts` `CallToken`; `lib/api/call.ts` `getCallToken`; `lib/hooks/call/`: `useCallSession(campaignId)` → `{ status, join, leave, connection }`; `useCallAutoLeave` (alone 5 min / silence 30 min → leave + toast); constants in `lib/constants/call.ts`.
- `useCallSession` leaves on `session-changed { active: false }`.
- Tests: auto-leave timers; leave on the session-ended event.

### B3. Call host + session coupling (0.75 d)
- `CallProvider` + `CallHost` in `app/(app)/campaigns/[id]/layout.tsx` (`!isCopy`), no LiveKit import; `CallRoom` (all LiveKit code) via `next/dynamic` on the first join, prefetched when a session is active.
- `useCall()` context: `GameSessionButton` calls `join()` after start; players' toast "Join call" calls `join()`.
- **Gesture:** on the click, call `getUserMedia({ audio: true })` immediately (in parallel with the start/token requests) and publish that track after connect, so the mic permission is tied to the click even if the round trips are slow; if `room.canPlaybackAudio` is false, show "Enable sound" (`room.startAudio()` on click).
- Room options unchanged from the reviewed plan: `adaptiveStream`, `dynacast`, video one layer 320×180@15 fps ~150 kbps, no simulcast, VP8, SDK audio defaults, no Krisp.
- The call survives navigation (lives in the layout); leaving the campaign disconnects.
- Free DM (billing on): the session starts and is tracked; the call tile is locked (DM click → `PLAN_UPSELL_EVENT` `call.voiceLocked.dm`; players see no join button).

### B4. Call dock UI per context (2.5 d)
One dock, several **slots**: `useCallDockSlot({ el, variant })` lets a surface register a DOM target; the dock portals into the last registered slot and falls back to the floating corner. Variants: `page`, `battle`, `showConsole`, `showStage`.

View modes (per viewer, `createStorageFlag('call-dock-mode')`): `collapsed` (tile/pill only, **no `<video>` mounted** → adaptiveStream sends no video), `speaker` (one tile of the current speaker, fades out 3 s after silence), `strip` (all tiles). Defaults: battle and show stage `speaker`; other pages `collapsed`; phones always `collapsed` + sheet. Entering a battle switches `strip` → `speaker` unless the user pinned it.

Sizes: tiles ≤ 180p rendered (matches the one video layer), at most 6 visible; a camera-off participant = avatar + name; speaking = neutral light ring (gold only for meaning, per the design rule); muted = slashed mic icon.

Tools follow the battle `ToolTile` style (icon + tooltip with hotkey): **Call** tile (opens the menu: mode, mic, camera, devices via `HudFormMenu`, leave), **`M`** = mute/unmute (no conflicts: battle uses H/P/L/B/Q/E/N/Z).

**Battle, desktop** — the call tile joins `SceneTopButtons`; tiles live in a new `HudBlock` `call` (added to `HudBlockKey`, so `H` hides it with the HUD), under the top buttons, right offset `0.75rem + var(--hud-dm-w) + var(--hud-dock-side-w)` like the action column, so it never covers the DM panel, drawers, initiative or the hero cluster.
```
┌──────────────────────────────────────────────────────────────┐
│[Round]        [── initiative track ──]     [DM][⚙][Log][📞] │
│                                                     ┌──────┐ │
│                                                     │speakr│ │ speaker 128×72
│                      battle map                     └──────┘ │ (strip: ≤4 stacked)
│                                                              │
│[Hero cluster]                        [result][audio][dock]   │
└──────────────────────────────────────────────────────────────┘
```
**Battle, phone 390 px** — no video in battle on phones; the tile only.
```
┌──────────────────────┐
│[R]       [⚙][Log][📞]│  ring on 📞 = someone speaking
│         map          │  tap 📞 → bottom sheet: people, mic state,
│ [hero]   [turn dock] │  [mic][cam][leave]
└──────────────────────┘
```
**Show, DM console** — the 📞 tile in the stage corner strip `[H][P][⛶][📞]`; tiles in a new **Call** tab of the control rail (`HudTabs`: World map · Music · Sounds · Call, 2 columns of 160×90). `clean` mode and fullscreen: tile only, the DM is presenting.
```
┌──────────── stage ─────────────┐┌─ rail ───────────────────┐
│[H][P][⛶][📞]                   ││ now playing · on screen  │
│            slide               ││ [World|Music|Sounds|Call]│
└────────────────────────────────┘│  ▢▢ / ▢▢ / ▢▢  160×90   │
[deck strip][‹ n/m Next][curtain][End][ink]└────────────────┘
```
**Show, player stage (incl. fullscreen/immersive)** — the 📞 tile in the left corner strip `[Exit | audio][📞]`; `speaker` tile under it; `collapsed` = audio only. `:root:fullscreen` keeps fixed layout elements visible (check).
```
┌───────────────────────────────────────────┐
│[Exit|audio][📞]               [Dice][⛶]   │
│ ┌──────┐ speaker 128×72, fades after 3 s  │
│ └──────┘          slide                   │
└───────────────────────────────────────────┘
```
**Other campaign pages** — floating bottom-right (rail is left), above `ToastHost`; stacks with the corner `AudioDock` if present.
```
 rail │ content                 ┌────────────────────────────┐
      │                         │ ▢ ▢ ▢ ▢ ▢ ▢   160×90 strip │
      │                         │ 5● [🎙][📷][⚙][⏻]  [‹]   │
      │                         └────────────────────────────┘ collapsed = pill
```
**Phone, any page** — pill bottom-right above the safe area; tap → bottom sheet, 2 columns of 160×90 (≤ 6); closing the sheet unmounts video.

Camera lock (`video: false`): DM click → upsell event `call.cameraLocked.dm`; player → tooltip "the DM needs Legend", no link.

- `messages/{uk,en}/call.json`; whats-new entry `campaignCall`.
- Tests (happy-dom, LiveKit hooks mocked): `collapsed` mounts no `<video>`; `speaker` shows exactly one tile; the battle slot hides on `H`; `M` toggles the mic and is ignored while typing; locked camera dispatches the upsell (DM) / shows the hint (player); the dock falls back to the corner when no slot is registered.

### B5. Docs and finish (1 d)
- `docs/architecture/call.md` (new, README link); `billing.md` features and server gates; `ui-layers.md` (call dock slots); `.env.example` `LIVEKIT_*`; `docs/STATUS.md`.
- `/simplify`, final Opus review, full `pnpm test:run`.

---

## Part C — Camera on token (later, 1.5 d)
Per-viewer toggle (`createStorageFlag('call-token-cams')`, hotkey **`V`**, an entry in the call tool menu): each player's live camera replaces their character's avatar inside the token.
- Technique: tokens are DOM (`MapToken` → `Portrait` `<img>` in a positioned button over the canvas layers), so a `<video>` replaces the `<img>` in `Portrait`; no WebGL texture. FX wrappers (`HitFrame`, flash, `StatusAuras`) stay around it.
- Identity → tokens: LiveKit identity = `userId`. A token shows the camera when `basicInfo.sourceType` is a character, `basicInfo.controlledBy === userId`, no `summonedBy` (summons keep avatar), no `charmOrigin` (charmed control is temporary). Several characters of one user → each token attaches the same track. DM units never.
- Data path without LiveKit in the battle bundle: `CallRoom` publishes `Map<userId, attach(el) => detach>` through a context owned by `CallProvider`; `useCallCamera(userId)` in `lib/hooks/call` returns the attach function or null; `Portrait` falls back to the avatar on null, camera off, muted track or `video: false`.
- Perf: one 180p layer; video only when the token's `portraitPx ≥ 40` (else avatar); at most 6 video tokens; `adaptiveStream` pauses tracks whose elements are off-screen or hidden (fogged tokens are not rendered); own token = local preview, mirrored.
- Tests: mapping (summon, charmed, DM unit, two heroes of one user); fallback paths; the toggle hotkey.

---

## Verification
- **Part A (local, no LiveKit):** DM + player (accounts in `reference-test-accounts.md`), two profiles. Start from the dashboard → player toast; travel on the world map attaches to the session; a battle with a KO and a crit, loot, a level-up, a quest completed, a scene section played → end → summary page and dashboard card show them; start again while active → the old one is ended with a summary; idle auto-end: leave the session untouched 15 min (no actions, nobody in the call) → ended with `endedAt` = last action; with people in the call it stays open; cron route (curl).
- **Part B:** two profiles + a phone on LAN via `next start`: start → DM auto-joins (mic prompt once), player joins from the toast; no CSP/Permissions-Policy errors; navigation battle ↔ show ↔ scenario keeps the call; dock placements of B4 on desktop and 390 px; end session → everyone disconnected within seconds (LiveKit dashboard: room gone); token without a session → 409; gating with `BILLING_MODE=on` + grants: Free DM no call, Hero voice only (camera publish rejected by LiveKit), Legend cameras; `off` → all open; auto-leave alone 5 min.
- Preview deploy with real env: 3+ people on different networks incl. mobile data; compare LiveKit minutes/GB with "Costs".

## Costs
Prices checked 2026-12-17 ("verified" = read from the provider's page that day; the rest are estimates).

**LiveKit Cloud (verified, https://livekit.com/pricing, https://docs.livekit.io/home/cloud/quotas-and-limits/)**

| | Build | Ship | Scale |
|---|---|---|---|
| Price per month | $0 | $50 | $500 |
| Participant minutes included | 5,000 | 150,000 | 1.5M |
| Minute overage | hard cap | $0.0005 | $0.0004 |
| Downstream data included | 50 GB | 250 GB | 3 TB |
| Data overage per GB | hard cap | $0.12 | $0.10 |

A participant minute = one connected user, muted or not; no cheaper audio-only minute (verified). Cameras cost only data. Rooms now exist only during a session and are deleted at its end, so forgotten tabs cost at most until the session ends or auto-leave fires.

**Load of one active campaign per month** (assumed: 4 sessions × 4 h × 6 people): 5,760 minutes; data: voice ≤ 8.6 GB, voice + 6 cameras at one 180p layer ~43 GB.

**Cloud bill and the self-host trigger (C).** Only Hero and Legend campaigns call now (Free DMs have no call).
- Ship covers ~26 voice campaigns (minutes) or ~5 camera campaigns (data: 250 / 43 GB), whichever comes first.
- Marginal cost above Ship: voice ≈ $3.9 per campaign, cameras ≈ $8.0.
- **Trigger: the first invoice above $50.** Self-hosting takes ≈ 1.5 days (domain, TLS, TURN, UDP, monitoring), so start preparing at ~70% of the Ship allowance (LiveKit usage alert) to switch before the overage repeats.

**Self-hosted LiveKit** (estimate): Hetzner from €5.49/month shared, €36.99/month dedicated (verified, excl. VAT); 20 TB traffic included not verified. 1–25 campaigns ≈ €6–15/month; 200 campaigns ≈ €40–75/month.

**Revenue check** (`PLAN_PRICES`, VAT included; net after VAT and Stripe Managed Payments fees assumed ≈ €9 Hero, ≈ €19 Legend at the new €24.99)

| Case, on Cloud above the Ship allowance | Call cost / month | Covered by net price? |
|---|---|---|
| Free DM | $0 (no call) | — |
| Hero DM, 1 voice campaign | ≈ $3.9 | yes |
| Hero DM, 5 active voice campaigns | ≈ $19.5 | no on Cloud, yes on self-host |
| Legend DM, 1 campaign with cameras | ≈ $8.0 | yes, ~40% of net (was ~50% at €19.99) |
| Legend DM, 3 campaigns with cameras | ≈ $24 | no on Cloud (≈ €23 vs €19), yes on self-host |

Uncovered cases exist only above the Ship allowance, and policy C moves us to self-host at the first such month; on self-host every paid case is covered.

**Dev cost** (estimate, one implementer)

| Part | Days |
|---|---|
| P. Legend price + lookup-key fallback | 0.5 |
| A1 migration + service + routes | 1 |
| A2 summary loader + builder | 1.5 |
| A3 button, player notice, card, detail | 1.5 |
| A4 idle auto-end | 0.5 |
| A5 AI retelling | 0.75 |
| A6 i18n, onboarding, docs | 0.5 |
| **Part A** | **5.75** |
| B1 features, headers, token, room open/close | 1 |
| B2 API + hooks | 0.5 |
| B3 host + session coupling | 0.75 |
| B4 dock per context | 2.5 |
| B5 docs, review, live check | 1 |
| **Part B** | **5.75** |
| **MVP (P + A + B)** | **≈ 12** |
| C. Camera on token (later) | 1.5 |

## Review changes (2026-12-17)
- Cameras Legend-only (`callVideo`), server-enforced `canPublishSources`, locked camera with the existing upsell; Permissions-Policy and CSP blockers; one 180p layer; collapsed dock mounts no video; auto-leave; LiveKit loaded on first join; token TTL 10 min; rate limit. Removed: draggable dock, `useCallControls`, pre-join count. Dropped: `maxParticipants`, other codecs, disabling audio RED, disconnect on hidden tab.

## Review changes (2026-12-17, game session)
- Owner decisions A–E integrated: voice Hero+ (R1 dropped), billing off = open, self-host at the first invoice above $50 (R3 tightened from ~$100), Legend €24.99/€249 (Part P), game session (Part A).
- The call room now hangs off the active session (`session-<id>`): token 409 without a session, `deleteRoom` at the end. The MVP's "no migration" decision is superseded by the A1 expand-only migration.
- Sessions reuse `world_sessions` and its existing one-active partial unique index; the trail attaches to the same row; no rename.
- Found: a price change through `transfer_lookup_key` would silently drop webhooks of grandfathered subscribers (`syncSubscription` maps by `lookup_key` only); fix added to Part P.
- Found: quests and scene sections have no usable change timestamps → start/end state diff; show slides have no history → skipped in MVP.
- Dock placement per context (slots, speaker mode, battle `HudBlock`, show rail tab, phone sheets) and hotkey `M`; camera-on-token as Part C.
- Estimate 4.5 d (call only) → ≈ 12 d (price + session + call), + 1.5 d for Part C.

## Owner answers (2026-12-17)
- Q1. No subscribers yet → no grandfathering.
- Q2. AI retelling on **Hero+** (`aiAssistant`, DM's key) — as planned.
- Q3. Idle auto-end after **15 min** without activity (A4), not a 12 h cap.
- Q4. Show slides are **not** in the summary.
- Q5. Summary is **DM only** for now.

## Later (not MVP)
- Participant count before joining (LiveKit webhook → Pusher).
- Enlargeable tiles with a 360p simulcast layer.
- Music ducking while people speak.
- Self-hosted LiveKit node (trigger C), as part of `docs/product/infra-prod-plan-2026-10-28.md`.
