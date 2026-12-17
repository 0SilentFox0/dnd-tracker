# Game session (Part P + Part A) — execution plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** Legend price €24.99/€249 with a safe Stripe price-change path, and a DM-started game session (on `world_sessions`) that ends manually, on replace or after 15 idle minutes and stores a deterministic summary plus an optional AI retelling.

**Architecture:** A domain service `lib/server/sessions/` sits on top of `lib/server/world/session-store.ts`; the world panel and the new dashboard button both go through it, so every ended session gets a summary. The summary is a pure builder (`lib/utils/sessions/summary.ts`) over narrow source queries, built once at the end and stored in `world_sessions.summary`.

**Tech stack:** Next.js 16 route handlers, Prisma 6 (expand-only migration), TanStack Query, Pusher (`publishToUsers`), next-intl.

**Spec:** `docs/superpowers/plans/2026-11-28-campaign-video-call.md` (Part P, Part A, Verification → Part A). Research: `docs/superpowers/research/2026-11-28-campaign-video-call.md`. Executors read the spec section of their task.

## Global constraints
- Worktree `/Users/silentfox/Work/dnd-tracker-session`, branch `feat/game-session`. Never touch `/Users/silentfox/Work/dnd-tracker`.
- Implementers write tests but **do not run** vitest/eslint/tsc; the controller runs `pnpm test:related`, eslint per file, tsc, `pnpm cycles` after each dispatch.
- Migrations expand-only; no `CREATE TABLE` here (only columns + indexes).
- Layering: route → `lib/api/sessions.ts` → `lib/hooks/sessions/` → `types/sessions.ts`; components never import `lib/api` or call `fetch`. Query keys via `sessionKeys` factory.
- No Cyrillic in code/comments; texts in `messages/{uk,en}/session.json`; non-React code returns keys.
- Errors `{ error, issues? }` via `errorResponse` + `API_ERRORS` and `errors.json` keys in both locales.
- Egress: no polling; one narrow query per source; never select `battle_events.details`/`resultText` or `scenario_pages.content` whole.
- AI provider key never in logs, errors or responses.
- Design: restrained, gold only for meaning; action buttons/tiles like `HudToolTile` with tooltip.
- Minimal comments (only non-obvious "why", one line, English).
- Commit after each task with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; git email must be the repo's configured one (don't change it).

## Decisions (beyond the spec)
- `endReason`: `'dm' | 'idle' | 'replaced'` (spec uses both "auto" and "idle"; we store `'idle'`).
- Idle cron: **no new Vercel cron**; `endIdleSessions()` is called from the existing daily `app/api/cron/assistant-cleanup/route.ts` (Hobby cron budget).
- `MAX_WORLD_SESSIONS` (200) keeps applying to game sessions.
- Default name `session.defaultName` = "Session {n}", `n = count + 1`, translated in the route with `getTranslator` in the DM's locale.
- Summary build failure never blocks ending: the session ends with `summary = null`, error logged; `GET [sessionId]` rebuilds once when `endedAt` is set and `summary` is null.
- Summary lists are capped at 20 items each with a sibling `more: number`.

## Review focus
1. Two tabs press "Start" at once → one session, the other gets 409 `WORLD_SESSION_CONFLICT`, never two active rows (T2 test).
2. "End" pressed twice / end racing idle auto-end → one summary, second call returns the ended row unchanged (T2 test: claim via `updateMany where endedAt null`).
3. Session started, nothing happened, DM closes the laptop → lazy end on next dashboard load with `endedAt = startedAt` (no activity) and duration 0, not hours (T5 test).
4. Battle that started before the session and finished inside it counts; one that finished before does not; a personal battle copy (`ownerUserId` set) never counts (T3 test).
5. Player opens the dashboard while a session is live → one toast, not one per re-render or per navigation; dismissed pill stays dismissed for that session id (T6 test).

---

### Task 1 (dispatch 1): Part P — Stripe metadata fallback + Legend price

**Files:** modify `lib/server/billing/sync.ts`, `scripts/billing/setup-stripe.ts`, `lib/constants/plans.ts`, `docs/architecture/billing.md`; tests `lib/server/billing/__tests__/sync.test.ts`, the existing `plan-display` test (find with `grep -rl plan-display lib --include=*.test.ts`).

**Interfaces:** produces `resolvePriceTier(price: Stripe.Price): { plan: PaidPlanId; interval: BillingInterval } | null` (exported from `sync.ts` or `lib/constants/plans.ts` next to `parsePriceLookupKey`).

- [ ] `resolvePriceTier`: `parsePriceLookupKey(price.lookup_key)` → else `price.metadata.planId` + `price.metadata.interval` (validated against `PAID_PLAN_IDS`/intervals) → else, when `price.product` is an expanded object, `product.metadata.planId` + `price.recurring?.interval` → else `null`. `syncSubscription` uses it; the warn log keeps `lookupKey` and adds `priceId`.
- [ ] `setup-stripe.ts`: `prices.create` gets `metadata: { planId, interval }`; for an existing matching price without that metadata → `prices.update(id, { metadata })` (backfill, idempotent).
- [ ] `PLAN_PRICES.legend` = month `{ eur: 2499, usd: 2499, pln: 10499 }`, year `{ eur: 24900, usd: 24900, pln: 104900 }`.
- [ ] `billing.md`: price table Hero €11.99 · €119, Legend €24.99 · €249 (+ USD/PLN), a paragraph on the metadata fallback and that price changes must go through `setup-stripe.ts` (sandbox, then live). Language: match the file.
- [ ] Tests: price with `lookup_key: null` + `metadata { planId: 'legend', interval: 'year' }` → row upserted with legend/year; expanded product metadata + `recurring.interval` → tier; neither → warn, no upsert (existing case); plan-display shows Legend 24.99 / 249 in eur, usd and 104.99 / 1049 pln.
- [ ] Grep `messages/` and `app/` for `19.99|199|84.99` price literals; none expected.
- [ ] Commit `feat(billing): Legend €24.99, price metadata fallback in subscription sync`.

---

### Task 2 (dispatch 2): A1 — migration, types, session service, world handlers

**Files:**
- Create: `prisma/migrations/2026121700000x_game_sessions/migration.sql` (timestamp after the latest existing folder), `lib/constants/sessions.ts`, `types/sessions.ts`, `lib/server/sessions/service.ts`, `lib/server/sessions/events.ts`, `lib/server/sessions/start-state.ts`, tests in `lib/server/sessions/__tests__/`.
- Modify: `prisma/schema/core.prisma` (`WorldSession`, `CharacterLog`, `InventoryLog`, `User` back-relation), `lib/server/world/session-store.ts`, `lib/server/world/session-handlers.ts`, `lib/pusher/channels.ts`, `lib/constants/api-errors.ts`, `messages/{uk,en}/errors.json`.

**Migration:**
```sql
ALTER TABLE "world_sessions" ADD COLUMN "summary" JSONB, ADD COLUMN "startState" JSONB,
  ADD COLUMN "endReason" TEXT, ADD COLUMN "startedById" TEXT;
ALTER TABLE "world_sessions" ADD CONSTRAINT "world_sessions_startedById_fkey"
  FOREIGN KEY ("startedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "character_logs_campaignId_createdAt_idx" ON "character_logs"("campaignId","createdAt");
CREATE INDEX "inventory_log_campaignId_createdAt_idx" ON "inventory_log"("campaignId","createdAt");
```
(Check the real users table name/FK naming in earlier migrations; schema `@@index([campaignId, createdAt])` on both models.) Run `pnpm exec prisma generate` only (no DB access needed by the implementer).

**Types (`types/sessions.ts`):**
```ts
export type SessionEndReason = 'dm' | 'idle' | 'replaced';
export type LogLine = { key: string; params?: Record<string, string | number> };
export type SessionHeadline = { battles: number; victories: number; downed: number; crits: number; levelUps: number; loot: number; legs: number; questsCompleted: number; scenes: number };
export type Capped<T> = { items: T[]; more: number };
export type SessionSummary = {
  v: 1; durationMin: number; headline: SessionHeadline;
  battles: Capped<{ id: string; name: string; outcome: 'victory' | 'defeat' | 'unfinished'; rounds: number; downed: string[]; crits: number }>;
  heroes: Capped<{ characterId: string; name: string; levelUps: number; logKeys: LogLine[]; loot: { name: string; qty: number }[] }>;
  travel: { legs: number; rests: number; places: string[] };
  quests: Capped<{ id: string; title: string; completed: boolean; objectivesDone: string[]; dmOnly: boolean }>;
  scenes: Capped<{ id: string; title: string; chapters: string[] }>;
  ai?: { text: string; model: string; at: string };
};
export type SessionStartState = { quests: { id: string; status: string; doneObjectiveIds: string[] }[]; playedSections: { pageId: string; ids: string[] }[] };
export type GameSessionView = { id: string; name: string; startedAt: string; endedAt: string | null; endReason: SessionEndReason | null };
export type ActiveSessionResponse = { session: Pick<GameSessionView, 'id' | 'name' | 'startedAt'> | null; call: { configured: boolean; voice: boolean; video: boolean } };
export type SessionDetail = GameSessionView & { summary: SessionSummary | null };
export type SessionChangedEvent = { campaignId: string; sessionId: string; active: boolean };
```

**Service (`lib/server/sessions/service.ts`, `import 'server-only'`):**
```ts
startGameSession(campaignId: string, input: { name: string; description?: string; color?: string; byUserId: string | null }): Promise<WorldSession>
endGameSession(campaignId: string, sessionId: string, reason: SessionEndReason, opts?: { endedAt?: Date }): Promise<WorldSession>
getActiveSession(campaignId: string): Promise<{ id: string; name: string; startedAt: Date } | null>   // T5 adds lazy idle end
getSessionDetail(campaignId: string, sessionId: string): Promise<SessionDetail | null>              // rebuilds a null summary once
```
- `startGameSession`: active id → `endGameSession(..., 'replaced')`; then `startSession(campaignId, data, { startState, startedById })` where `startState = await readStartState(campaignId)` (`start-state.ts`: quests `id,status` + completed objective ids; played section ids per scene page via the `jsonb_path_query_array(... ? (@.played == true).id)` pattern from `readLastScene`, no content loaded). Then `after()` → `publishSessionChanged(campaignId, { sessionId, active: true })` + `publishWorldChanged(campaignId, null)`.
- `session-store.ts` `startSession`: drop the `updateMany` that silently ends the active row (the service ends it first); accept `extra: { startState?, startedById? }`; P2002 → `WORLD_SESSION_CONFLICT` stays.
- `endGameSession`: `updateMany({ where: { id, campaignId, endedAt: null }, data: { endedAt: opts.endedAt ?? new Date(), endReason: reason } })`; count 0 → return the row as is (404 handling in the route via `loadOwned` first). Then `buildAndStoreSummary(sessionId)` (T3; in T2 a stub in `lib/server/sessions/summary-store.ts` returning `null` so T2 compiles) inside try/catch (log `[sessions] summary failed` with `sessionId` only). `after()` → publish `active: false` + world changed.
- `events.ts`: `publishSessionChanged(campaignId, { sessionId, active })` loads `campaignMember` userIds (pattern of `publishGameClock` in `lib/server/campaigns/game-clock.ts`) → `publishToUsers(ids, SESSION_CHANGED_EVENT, event, { action: 'session changed' })`. `SESSION_CHANGED_EVENT = 'session-changed'` in `lib/pusher/channels.ts`.
- World handlers: `sessionStartHandler` → `startGameSession` (byUserId from `withDM` access); `sessionPatchHandler` with `end` → `endGameSession(..., 'dm')` then apply the other fields.
- `API_ERRORS.SESSION_NOT_ACTIVE` (`errors.sessionNotActive`), `SESSION_NOT_FOUND` = reuse `WORLD_SESSION_NOT_FOUND`, `SESSION_NOT_IDLE` (`errors.sessionNotIdle`).

**Tests** (`lib/server/sessions/__tests__/service.test.ts`, follow the mocking style of `lib/server/world/__tests__/` session tests):
- start while one is active → previous ended with `endReason: 'replaced'`, summary builder called once for it, new row has `startState` and `startedById`.
- concurrent start: store throws P2002 → `WorldSessionError(WORLD_SESSION_CONFLICT)`.
- end twice → second returns the row, builder not called again, no second publish.
- builder throws → session still ended, returns row, logs without throwing.
- world `PATCH { end: true }` goes through `endGameSession` with `'dm'`.
- `publishSessionChanged` sends to every member id with `SESSION_CHANGED_EVENT`.

### Task 3 (dispatch 2): A1 — session routes, client API, hooks

**Files:** create `app/api/campaigns/[id]/sessions/route.ts` (POST start), `sessions/active/route.ts` (GET), `sessions/[sessionId]/route.ts` (GET detail), `sessions/[sessionId]/end/route.ts` (POST), `lib/server/sessions/handlers.ts`, `lib/schemas/sessions.ts`, `lib/api/sessions.ts`, `lib/hooks/sessions/{keys.ts,index.ts,use-active-session.ts,use-session-mutations.ts,use-session-summary.ts,use-session-changed-sync.ts}`; tests `lib/server/sessions/__tests__/handlers.test.ts`, `lib/hooks/sessions/__tests__/`.

- Routes thin; handlers use `withDM` / `requireCampaignAccess` / `requireNonDemoDM`, `parseBody`, `loadOwned`, `checkRateLimit` (start: reuse an existing limiter config pattern, e.g. 10/10 min per user), `getTranslator` for the default name.
  - `POST sessions` body `{ name?: string; description?: string; color?: string }` (reuse `nameSchema`/`sessionDescription`/`hexColor` from `lib/schemas/world.ts`) → 201 `GameSessionView`; DM non-demo; 409 on `WorldSessionError`.
  - `GET sessions/active` (any member) → `ActiveSessionResponse`, `call` all `false`.
  - `POST sessions/[sessionId]/end` body `{ reason?: 'dm' | 'idle' }` (default `'dm'`; `'idle'` handled in T5 — in T3 treat as `'dm'` behind a TODO-free branch that T5 replaces) → `GameSessionView`.
  - `GET sessions/[sessionId]` (DM) → `SessionDetail`.
- `lib/api/sessions.ts`: `getActiveSession(campaignId)`, `startSession(campaignId, body?)`, `endSession(campaignId, sessionId, reason?)`, `getSessionDetail(campaignId, sessionId)`, `retellSession(campaignId, sessionId)` (T8 route).
- Hooks: `sessionKeys = { all: (c) => ['sessions', c], active: (c) => [...all(c), 'active'], detail: (c, s) => [...all(c), 'detail', s] }`; `useActiveSession(campaignId, { enabled })` (`staleTime: Infinity`, refreshed only by invalidation); `useStartSession(campaignId)`, `useEndSession(campaignId)` (invalidate `all` and the world sessions key used by `SessionsPanel`); `useSessionSummary(campaignId, sessionId, initial?)`; `useSessionChangedSync(campaignId, onChange?)` — subscribes to the user's `notifyChannelName` the way `NotificationsSync`/game-clock sync does (find the existing subscribe helper), invalidates `sessionKeys.all` and calls `onChange(event)` when `event.campaignId === campaignId`.
- Tests: player → 403 start/end, 200 active; demo copy → 403 start; end on another campaign's session → 404; start returns 201 with default name "Session 3" when 2 exist (translator mocked); `useSessionChangedSync` invalidates only for its campaign.

---

### Task 4 (dispatch 3): A2 — pure summary builder

**Files:** create `lib/utils/sessions/summary.ts`, `lib/utils/sessions/__tests__/summary.test.ts`, fixtures inline.

```ts
export type SessionSources = {
  battles: { id: string; name: string; status: string; currentRound: number; startedAt: Date | null; completedAt: Date | null; winner: 'party' | 'enemies' | null }[];
  battleEvents: { battleId: string; type: string; crit: boolean; downedNames: string[]; createdAt: Date }[];
  characterLogs: { characterId: string; characterName: string; kind: string; data: Record<string, unknown>; createdAt: Date }[];
  inventory: { characterId: string; kind: string; itemName: string | null; qty: number; createdAt: Date }[];
  travel: { kind: string; rest: boolean; placeName: string | null; createdAt: Date }[];
  quests: { id: string; title: string; status: string; visible: boolean; objectives: { id: string; title: string; completed: boolean; visible: boolean }[] }[];
  scenes: { id: string; title: string; playedAt: Date | null; sections: { id: string; title: string; played: boolean }[] }[];
  startState: SessionStartState | null;
};
export function buildSessionSummary(src: SessionSources, window: { start: Date; end: Date }, describe: (log: { kind: string; data: Record<string, unknown> }) => LogLine | null): SessionSummary
export const SUMMARY_LIST_CAP = 20;
```
- Window: `start <= t < end`. A battle counts when `startedAt < end` and (`completedAt == null` or `completedAt >= start`); `outcome`: completed + winner party → victory, completed otherwise → defeat, else unfinished (map `winner` from however the battle stores it; the loader T5 normalizes).
- Quests: completed = current `status === 'completed'` (check the real status literal in `lib/constants`) and start status differs; `objectivesDone` = completed now, not in `startState.doneObjectiveIds`; quest with nothing new is omitted; `dmOnly = !quest.visible` (objective-level hidden ones go only when the quest itself is hidden-flagged → keep simple: list hidden objectives too, `dmOnly` true if quest or any listed objective is hidden). No `startState` → quests empty.
- Scenes: pages with `playedAt` in window, plus pages whose played section ids grew vs `startState.playedSections`; `chapters` = titles of newly played sections.
- Heroes: level-ups from the `level_up` kind (check the real kind name in `describe-log.ts`), `logKeys` via `describe`, loot = positive `qty` grouped by `itemName`.
- Headline counts from the full (uncapped) lists. `durationMin = round((end - start)/60000)`.
- Tests: boundaries (event at `start` counts, at `end` does not); battle started before + finished inside counts; finished before doesn't; quest diff (completed, new objective done, hidden → dmOnly, no change → omitted); scenes diff; cap 25 battles → 20 items, `more: 5`, headline battles 25; empty sources → zero headline, `durationMin` correct.

### Task 5 (dispatch 3): A2 + A4 — source loader, summary store, idle detection

**Files:** create `lib/server/sessions/summary-sources.ts`, `lib/server/sessions/activity.ts`, fill `lib/server/sessions/summary-store.ts`, `lib/utils/sessions/idle.ts`; modify `service.ts`, `handlers.ts` (end with reason idle), `app/api/cron/assistant-cleanup/route.ts`, `lib/constants/sessions.ts`; tests.

- `loadSessionSources(campaignId, window, startState): Promise<SessionSources>` — `Promise.all` of one query per source, per the spec table: battles `ownerUserId: null` overlapping the window; battle events `battleId IN (...)`, `createdAt` in window, `cancelledAt: null`, only crit/downed types — implementer reads `lib/utils/battle/log/` to pick types and extracts `crit` via raw SQL `("details"->'crit') IS NOT NULL` or the equivalent narrow JSON path, never selecting `details`; character logs + inventory by `(campaignId, createdAt)` with character names via one `character.findMany({ where: { id: { in } }, select: { id, name } })`; travel by `sessionId` OR window; marker names in one query; quests with objectives (`select` only listed fields); scene pages by `playedAt` window or listed in `startState`, sections via `jsonb_path_query_array` (`$.sections[*].id/title/played`).
- `buildAndStoreSummary(sessionId)`: loads the row (`campaignId, startedAt, endedAt, startState`), sources, builds with `describe` = a key-only adapter over `describeCharacterLog` (returns its i18n key + params; check how `describeCharacterLog` output is shaped and needs `rules` — use `ruleSystemOf(campaign.rules)` per the systems registry rules), saves `summary` (≤ 20 KB guaranteed by caps), returns it.
- `SESSION_IDLE_MINUTES = 15`; `isSessionIdle(lastActivityAt: Date, now: Date): boolean` pure.
- `lastActivityAt(campaignId, since: Date): Promise<Date>` — max of `battle_events.createdAt` (campaign battles with `completedAt IS NULL OR completedAt >= since`), `character_logs`, `inventory_log`, `world_travel_log`, `quests.updatedAt`, `scenario_pages.updatedAt` (all `>= since`, `_max` aggregates), floored at `since` (= `startedAt`).
- `endIfIdle(campaignId, session): Promise<boolean>` — when `now - startedAt >= 15 min` and `isSessionIdle(last, now)` → `endGameSession(..., 'idle', { endedAt: last })`.
- `getActiveSession` applies `endIfIdle` and returns null when it ended.
- `POST end { reason: 'idle' }` → if not idle → 409 `SESSION_NOT_IDLE` with `{ error, lastActivityAt }`; else ended.
- `endIdleSessions(): Promise<number>` — active sessions with `startedAt < now - 15 min` (take ≤ 200), `endIfIdle` each, sequential; called from the cron route, result in its log/response.
- Tests: `isSessionIdle` edges (exactly 15 min → idle); `lastActivityAt` floors at `since`; idle end sets `endedAt = last` and `endReason 'idle'`; recheck rejects when a battle event is 5 min old; lazy `getActiveSession` ends an idle one and returns null; started 3 min ago → never idle; cron route calls `endIdleSessions` (extend its existing test if present); loader never selects `details`/`resultText`/`content` (assert the prisma call args).

---

### Task 6 (dispatch 4): A3 — session host, button, player notice

**Files:** create `components/sessions/{GameSessionHost.tsx,GameSessionButton.tsx,SessionLiveNotice.tsx}`, `lib/hooks/sessions/use-session-idle-watch.ts`, `lib/hooks/sessions/use-session-live-notice.ts`; modify `app/(app)/campaigns/[id]/layout.tsx` (mount host when `!isCopy` and the user is a member), `components/campaigns/dashboard/DashboardHero.tsx` (`dashboard-hero-actions`: button when `state.isDM && !state.isTemplate && !state.isDemoCopy`; add `isDemoCopy` to `state` from the page), `lib/i18n/core-namespaces.ts` (`session` in `CAMPAIGN_NAMESPACES`), `messages/{uk,en}/session.json`; tests in `components/sessions/__tests__/` (happy-dom).

- `GameSessionHost({ campaignId, isDM })`: `useSessionChangedSync`; DM → `useSessionIdleWatch`; player → `SessionLiveNotice`.
- `useSessionIdleWatch(campaignId, session)`: `lastSeen = max(startedAt, last session/world/battle Pusher event seen, last successful mutation via queryClient.getMutationCache().subscribe)`; `setInterval` 60 s; when `now - lastSeen >= SESSION_IDLE_MINUTES` → `endSession(..., 'idle')`; on 409 set `lastSeen = lastActivityAt`. No network while not idle.
- `GameSessionButton({ campaignId })`: idle → primary "Start game session" (one click, `useStartSession`); active → `HudPill` "Session live · h:mm" (ticks each minute, local) + "End session" opening the existing confirm dialog component (find the one used in `components/common`), `useEndSession`; pending states disabled; errors via `useToasts`.
- `useSessionLiveNotice(campaignId)`: on `session-changed { active: true }` and on first load with an active session → one toast "Session started" per session id (dedupe with a ref + `sessionStorage` key `session-notice:<id>` in try/catch); returns `{ live, dismiss }` for a small "Session live" pill that stays until dismissed (dismissal remembered per session id). On `active: false` → toast "Session ended", pill hidden.
- Tests: button idle → start called once; active shows pill and end asks to confirm before calling; host for player shows one toast on the event and on load with an active session, not again after rerender; dismissed pill stays hidden on remount for the same id; no button for template/demo copy; idle watch calls end after 15 min of fake time and not before; a mutation resets the timer.

### Task 7 (dispatch 4): A3 — dashboard card, detail page, world panel link

**Files:** modify `lib/server/campaigns/dashboard.ts` (+ `DmDashboardData` type), `components/campaigns/dashboard/CampaignRecentSession.tsx`, world `SessionsPanel` (find under `components/world`); create `app/(app)/campaigns/[id]/dm/sessions/[sessionId]/page.tsx` + `page-client.tsx`, `components/sessions/SessionSummaryView.tsx`; tests.

- `readDmDashboard` += `lastGameSession`: one query `worldSession.findFirst({ where: { campaignId, endedAt: { not: null } }, orderBy: { endedAt: 'desc' }, select: { id, name, startedAt, endedAt } })` + headline via `$queryRaw` `SELECT summary->'headline'` for that id (or a single raw query returning both). Type `{ id; name; startedAt: string; endedAt: string; headline: SessionHeadline | null } | null`.
- Card: when `lastGameSession` → date, duration, 3–4 headline counters (battles/victories, downed, level-ups, quests), link to the detail page; keeps the existing last/next chapter line from `latestSession`. None → current behaviour unchanged.
- Detail page: server `page.tsx` DM-only (follow other `dm/` pages' guard), `getSessionDetail` → 404 via `notFound()`; `page-client.tsx` renders `SessionSummaryView` (sections battles, heroes, loot, travel, quests with a "DM only" mark, scenes, AI retelling block with a "Retell with AI" button wired in T8). Labels from `session.json`; `LogLine` rendered with `t(line.key, line.params)`. Empty sections hidden; summary null → "Summary unavailable".
- `SessionsPanel`: ended rows link to the detail page; `endReason === 'idle'` shows "ended automatically" (add `endReason` to `WorldSession` type/`toWorldSession`).
- Tests: card falls back to the scene when no session ended; card shows counters; summary view hides empty sections and renders the DM-only mark; idle label in the panel.

---

### Task 8 (dispatch 5): A5 — AI retelling

**Files:** create `app/api/campaigns/[id]/sessions/[sessionId]/retell/route.ts`, `lib/server/sessions/retell.ts`, `lib/ai/prompts/session-retell.ts` (or next to existing prompts), tests.

- `POST` → `aiGuard(campaignId)` (from `app/api/campaigns/[id]/ai/ai-handlers/guard.ts`; move to `lib/server/ai/` only if importing across routes breaks layering — check ESLint), rate limit, `loadOwned` session, `summary` required (409 `SESSION_NOT_ACTIVE`-style key `errors.sessionSummaryMissing` if null), then a one-shot completion using the DM model + `loadApiKey` the way `lib/ai/compact.ts` / `dm-model.ts` do it, wrapped in `guarded()`. Input: `summary` without `ai` + campaign standing instructions (find where chat reads them) + output locale = DM's locale. Store `summary.ai = { text, model, at }`, return it.
- Errors never include the key or provider raw message (reuse the existing AI error mapping in `lib/ai/errors.ts`).
- `useRetellSession(campaignId, sessionId)` hook; button in `SessionSummaryView` (re-run replaces).
- Tests: AI not configured → 503; free plan with billing on → 403 `planFeature`; no key → existing AI error; prompt built only from summary fields (snapshot of prompt builder input contains no raw log keys like `details`); result stored in `summary.ai`.

### Task 9 (dispatch 5): A6 — i18n, whats-new, help, docs

**Files:** `messages/{uk,en}/session.json` (complete), `messages/{uk,en}/whatsNew.json`, `lib/onboarding/whats-new.ts` (`gameSession`), help article in `lib/onboarding/help/` + its messages (follow an existing article), `docs/architecture/sessions.md` (new, Ukrainian like neighbours), `docs/architecture/world-map.md` (sessions = game sessions), `docs/architecture/README.md` link, `docs/STATUS.md`.
- Check both locales have identical key sets (existing i18n parity test covers it).

---

## Controller checklist after each dispatch
`pnpm test:related <changed lib files>` · `pnpm exec eslint --fix <touched>` · `pnpm exec tsc --noEmit` (only when no other heavy job runs) · `pnpm cycles`. End of branch: `/simplify` (1–2 agents), full `pnpm test:run`, final Opus review, fix wave, live check per spec "Verification → Part A", merge via temp worktree into local `main`.
