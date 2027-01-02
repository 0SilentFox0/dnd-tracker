# Platform: auth, fonts, Pusher, prefetch

## Server-side session

`getClaims` (`lib/auth.ts`: `getSessionUserId` / `getAuthUser`; `requireAuth` in `lib/utils/api/api-auth.ts`) is verified locally against the project's asymmetric (ES256) JWT keys, no Supabase Auth round trip. `getUser` only where fresh email/metadata are written (`requireAuthUser`: create/join campaign; auth callback). The proxy runs only the CSRF check on `/api` — routes answer 401 themselves; pages get the session refresh and `/sign-in` redirects. Trade-off (accepted): a revoked session's JWT is trusted until it expires (≤ 1 h).

`lib/supabase/{client,server,middleware}.ts`: `client.ts` from `"use client"` code, `server.ts` (cookie-aware) from server components / route handlers.

## Вхід через Google на власному домені

`signInWithOAuth` показував у вікні Google `*.supabase.co`, тому вхід іде власним code flow: `app/auth/google/route.ts` (GET `?next=`, `safeNextPath`) кладе httpOnly-куку `g_oauth` (`state`, сирий `nonce`, `next`; sameSite lax, path `/auth/google`, 10 хв) і редіректить на Google з `redirect_uri=<origin>/auth/google/callback`, `prompt=select_account` і `nonce` у вигляді SHA-256. `app/auth/google/callback/route.ts` звіряє `state`, чистить куку, міняє `code` на `id_token` (`GOOGLE_CLIENT_SECRET` лише на сервері, відповідь не логуємо) і викликає `signInWithIdToken({ provider: 'google', token, nonce })` із сирим nonce (Supabase порівнює його хеш із claim). Далі `finishSignIn` (`lib/server/auth/post-sign-in.ts`: `ensureDbUser` + локаль) — спільний з `/auth/callback`. Помилки ведуть на `/sign-in?error=<код>` тими самими кодами, що й `/auth/callback`. Логіка — `lib/server/auth/google-oauth.ts`; `/auth/google` у `publicPaths` проксі.

Env: `GOOGLE_CLIENT_ID` (той самий OAuth-клієнт, що в Supabase → Auth → Google) і `GOOGLE_CLIENT_SECRET`; без них — редірект із `provider_disabled`. У Google Cloud дозволені redirect URI: `https://<домен>/auth/google/callback` і `http://localhost:3000/auth/google/callback`; на `*.vercel.app` превʼю вхід через Google не працює.

## Campaign owner vs co-DM

A campaign can have several members with the `dm` role, but one owner, `campaigns.dmUserId` (the plan and its limits are the owner's). A co-DM does everything a DM does except: delete the campaign and lower another DM to a player. Both check the owner on the server and answer the usual 403; deletion goes through `assertCampaignOwner` (`lib/server/campaigns/action-service/owner.ts`) for the HTTP route and for the assistant/MCP action (at prepare and again at execute), and the delete button is shown only to the owner in the campaign list and in the settings. Account deletion and the demo-copy cleanup delete through `deleteCampaignRows` and keep their own rules.

## Unknown URLs

`app/(app)/[...missing]/page.tsx` calls `notFound()` so a 404 renders per request; otherwise unmatched URLs got the build-time prerendered `_not-found` whose header lacked the real pathname/session, causing a hydration mismatch (React #418). `app/(app)/not-found.tsx` keeps its `useHydrated` gate; cost is one function call per unknown URL.

## Error pages

- `app/(app)/campaigns/[id]/error.tsx` is caught inside the campaign layout: the rail, the call, the session host and notifications stay mounted, only the page is replaced (test `app/(app)/campaigns/[id]/__tests__/error.test.tsx`). Music stops, because `AudioPlayerProvider` lives inside the battle, show and scenario pages; it returns on retry.
- `app/(app)/error.tsx` covers the rest; `app/global-error.tsx` replaces the whole document when a root layout fails, so it uses no providers and no router.
- All of them share `components/common/states/CrashState.tsx`: a generic text, the error digest, retry and a way out. The raw `error.message` is never shown.

## Fonts

Self-hosted (`public/fonts/*.woff2` + `@font-face` in `app/fonts.css`; latin+cyrillic subsets of OFL Google Fonts). Builds never fetch fonts — `next/font/google` broke Vercel builds and is banned by ESLint. First-paint faces are preloaded via `HUD_PRELOAD_FONTS`; files are cached immutable, so rename a file when its content changes.

## Pusher

`lib/pusher/server.ts` (`server-only`, routes/pipeline) / `lib/pusher/client.ts` (`pusher-js`, lazy-imported by `usePusherBattleSync`) / `lib/pusher/channels.ts` (names, safe for both) + `app/api/pusher/auth/route.ts` (перевірка доступу до каналу — `lib/server/pusher/channel-access.ts`). Battle pages fall back to polling if Pusher env vars are missing; in production `PUSHER_APP_ID`/`PUSHER_SECRET` must be set or events silently no-op. Channels: `private-battle-<id>` (all members), `private-battle-dm-<id>` (DM only, full unredacted battle delta; auth route checks the DM role), `private-user-<id>`.

**Revoked access.** Channel access is checked only on subscribe, so removing a member, lowering a DM to a player, a ban and an account deletion call `terminateUserSockets` (`lib/server/pusher/terminate-user.ts`: `after()`, following the commit; a Pusher failure is only logged). Pusher ends signed-in connections only, so the client calls `signin()` right after creation, signed by `app/api/pusher/user-auth/route.ts` with the session user id. All tabs of that user drop with close code 4009; pusher-js treats 40xx as final, so `lib/pusher/reconnect.ts` reconnects after 1 s (doubling to 60 s while it keeps happening) and leaves other 40xx codes alone. On reconnect every channel is authorized again: a refused one reports `onError` once and is not retried until the next connection, the rest resubscribe, and `usePusherConnection` runs its refetch. Both pusher auth routes refuse a banned user (`isUserBanned`, `lib/server/auth/banned.ts`): the access token still verifies locally after a ban. Limit: a tampered client that never signs in keeps its open connection until it drops by itself; Pusher has no server-side way to require sign-in or to drop such a socket, so closing this takes channel names that change with the membership.

## Data in the first HTML

Server pages call the GET handler's own function (`readBattleScene`, `readCharacterSheet`), take the body with `readOkJson` and wrap the client tree in `PrefetchedQuery` (`lib/providers/prefetched-query.tsx`) under the hook's query key; an error status just leaves the client to load as before. Query keys used on the server live in hook `keys.ts` files without `"use client"`.

## Account pages: session in the first HTML

`/profile`, `/settings/*`, `/library/sounds` layouts are server components: `getAccountSeed()` (`lib/auth.ts`, `getClaims`, no round trip) builds `{ user: SessionUser, hasPassword }` from the verified claims and passes it to `AccountSeedProvider` (`lib/hooks/auth/useSessionUser.tsx`). `useSessionUser` and the account UI (sidebar avatar/name, password tab) initialise from `useAccountSeed()`, so the first HTML is complete and there is no pop-in; `onAuthStateChange` still refreshes it on the client. A new account layout mirrors `app/(app)/profile/layout.tsx`. Profile summary data is prefetched the same way via `PrefetchedQuery` (`lib/server/profile/summary.ts`, types in `types/platform/profile.ts`).

## Egress

- Public Storage images and audio can be served through a Cloudflare cache Worker (`infra/media-worker`, host in `NEXT_PUBLIC_MEDIA_BASE_URL`). `toMediaUrl` rewrites the host at render time only; stored URLs stay canonical Supabase URLs, uploads still go to Supabase, unsetting the variable and redeploying rolls back (`NEXT_PUBLIC_*` is inlined at build). Free Workers plan: 100k requests/day.

Supabase free tier egress is a hard constraint: avoid re-reading large rows, prefer deltas over refetches, keep polling slow, serve Storage images through `next/image` (cached by Vercel) with long `cacheControl` on immutable uploads.

### Shared assets

Template icons shared between campaigns are immutable. New seeder uploads go to `sets/<template-key>/<sha1><ext>` in the `*-icons` buckets (`ICON_BUCKETS`, `lib/constants/platform/storage.ts`); the same content gives the same path, so re-uploads are skipped (`upsert: false`). Deleting objects in those buckets is forbidden (`lib/__tests__/icon-buckets-immutable.test.ts`), and existing URLs stay valid forever. A DM's local replacement is a new file under their own `{campaignId}/…` prefix and never overwrites a template file.

### Connection pool

`withSafePoolLimits` (`lib/db.ts`) adds `connection_limit` and `pool_timeout` to pooled URLs (Vercel, `pooler.` host or `pgbouncer=true`) without overwriting values already in the URL. Default is 5 connections per instance on Vercel (Fluid Compute serves several requests per instance; Supavisor transaction mode holds many clients) and 10 in dev. Override with `PRISMA_CONNECTION_LIMIT`. After a deploy, check the client count in Supabase → Database → Pooler.

## Profile and avatar

`useSessionUser` returns `SessionUser { id, email, name, avatarUrl }` (`lib/utils/auth/session-user.ts`) and re-derives on `onAuthStateChange`. Avatar resolution order: `user_metadata.custom_avatar_url` (own upload) (accepted only when hosted in our `user-avatars` bucket, since `user_metadata` is client-writable) > OAuth `avatar_url`/`picture` > initials on a hue derived from the user id (`lib/utils/auth/avatar.ts`; `UserAvatar` in `components/auth`). Removing the custom photo falls back to the Google photo, not straight to initials.

Upload goes through the signed-ticket flow into the public bucket `user-avatars` (not `avatars`, which holds campaign character images): `POST` ticket route (`ensureBucket` creates the bucket lazily on the first upload, so no prod setup) -> the browser crops to a 256x256 WebP, or JPEG when the browser (Safari/iOS) cannot encode WebP (`cropSquareToBlob`; the ticket route takes the real `contentType`, is rate-limited per user) and `uploadToSignedUrl` -> commit route accepts only a URL under `user-avatars/<own userId>/` (400 otherwise) and writes `custom_avatar_url` with the admin client; a second upload deletes the previous object, remove clears the metadata and the object. `useAvatar` (`lib/hooks/auth`) guards against double clicks and refreshes the session so the header updates at once.

`/profile` (`app/(app)/profile`) is the account hub: `AvatarEditor` plus the list from the `PROFILE_MENU` registry (`components/layout/account/profile-menu.ts`), the same registry feeds the header dropdown, so a new entry is one row. Unauthenticated requests redirect to `/sign-in?next=/profile`.

## Account deletion

`/profile` → danger zone (`components/profile/DeleteAccountSection.tsx`): a dialog that enables the button only when the typed email matches (case-insensitive). `useDeleteAccount` (`lib/hooks/account`) → `DELETE /api/account` (`requireAuthUser` → `parseBody(deleteAccountSchema)` → session email check, 400 `accountEmailMismatch`) → `deleteAccount(userId)` (`lib/server/account/delete-account.ts`). On success the route clears the session cookies with a local `signOut`, the hook signs out and goes to `/`.

Service order (all DB work in one transaction):
1. Lock the user's template rows (`SELECT ... FOR UPDATE`; a concurrent clone takes a key-share on the template, so it waits), then the **template guard** (`template-guard.ts`): if a template the user DMs is the source of another user's campaign (`campaigns.createdFromId`, `campaign_source_syncs.sourceCampaignId`, `campaigns.baseSourceId`), it throws `AccountDeleteBlockedError` → 409 `accountDeleteBlocked`, and nothing is deleted. Support resolves it by hand via `LEGAL.contactEmail`.
2. Collect the owned campaigns (`dmUserId`) inside the same transaction.
3. Still in the transaction:
   - delete each owned campaign through `deleteCampaignRows` (`lib/server/campaigns/lifecycle/delete-campaign-rows.ts`, shared with campaign delete; `Campaign.dm` is Restrict), then `deleteTemplateBaseRows` removes the published `*_base` rows of owned templates (keyed by `sourceCampaignId`, no FK; account path only);
   - hand heroes the user controls in other campaigns to that campaign's DM (`Character.controlledBy` is NOT NULL) and erase the private notes the user wrote, on heroes that others control now too;
   - delete the rows keyed by a plain `userId` with no FK (`AiThread`, `ApiToken`, `AssistantIntent`, `AssistantReceipt`, `CompendiumImportRun`) and null `BattleScene.ownerUserId`;
   - delete `users`, which cascades memberships, keys, notes, onboarding, sounds and quest tracking. A missing row is fine.
4. After commit:
   - invalidate the campaign lists of members, DMs of other campaigns the user joined and DMs of handed-over heroes, plus the reference caches of each deleted campaign;
   - plan the storage cleanup from the ids captured in the transaction (`storage-cleanup.ts`: `user-avatars` and `soundboard` by `<userId>/`, and `avatars`, `battle-maps`, `battle-music`, `scene-slides`, `world-maps` by `<campaignId>/`; `compendium-media` is skipped because its paths are sha256-addressed and shared between campaigns) and remove the files; a failed plan is logged at error level with the user and campaign ids (no PII) so the files can be removed by hand, and cleanup errors do not block;
   - hand the user's participants in unfinished battles of other campaigns to the DM (`reassignUserParticipants`, `lib/server/battles/reassign-user-participants.ts`): one `runGuardedBattleOperationCore` mutation per battle acting as the campaign DM (`reassign-controller`, pure part in `lib/utils/battle/participant/control/reassign-controller.ts`), setting `controlledBy` to `CONTROLLED_BY_DM` (reserve included), logging `battleLog.dm.unitAssigned` per participant, turning counter offers of those reactors into DM offers and resuming a held cast of the user as the DM. `controlledBy` is a column outside the snapshot, so `snapshotHash` stays valid. Keyed by `userId`, so it also runs on a retry; failures are logged with battle ids and never fail the request;
   - delete the Supabase auth user. "user not found" counts as success.

   A Supabase failure returns 500. A retry is idempotent: the `users` row is already gone, so only the auth user is removed (200). Once the auth user is gone, the session is invalid (401).

Tests: `lib/server/account/__tests__/delete-account.integration.test.ts` runs on a scratch DB (`pnpm exec vitest run --config vitest.integration.config.mts lib/server/account`), plus the route, hook and UI tests. The legal pages (Privacy/Terms) point to deletion in the profile, with the email as a fallback.

## User palettes

`User.palette` stores one of six validated IDs (`tavern`, `midnight`, `forest`, `parchment`, `amethyst`, `frost`). Authenticated `GET`/`PUT /api/theme` return private no-store responses and scope writes to `getSessionUserId()`. `lib/theme/palettes.ts` owns the allowed IDs and labels are in `messages/{uk,en}/common.json`. `ThemeProvider` uses an account-keyed local cache for first paint and cross-tab changes; the authenticated profile remains authoritative. The root layout stays static: a validated, path-aware bootstrap script applies the active cached preference before paint. Landing, authentication and print routes use their original colors. `app/palettes.css` defines the shared HUD and shadcn tokens, with `--book-*` tokens inherited by the shared spellbook used in profiles and battle. `User.palette` is nullable: null/unknown values use `tavern` during migration/backfill windows.

Themed surfaces use Tailwind tokens from `app/globals.css` (`bg-hud-page/surface/raised/panel`, `text-hud-soft/text/muted`, `--color-hud-edge*`/`glow`), never tavern hex values. There is no footer: the language dropdown and the swatch-only palette select live in `/settings/preferences`; the header avatar links to `/profile`, and `/profile`, `/settings/*`, `/library/sounds` share `AccountShell` (`components/layout/account/AccountShell.tsx`: game header + sub-tab strip, rendered from each segment layout). The spell book keeps a light paper page with dark ink in every palette (only the cover/accent follow the theme). List cards use `HudCard href` (stretched link) and `ZoomableEntityIcon` (icon click opens it).

## End-to-end battle check on a copy of prod

`./scripts/db/prodcopy-db.sh` (reads prod, recreates local DB `prodcopy`), then `DATABASE_URL=postgresql://postgres:postgres@localhost:54322/prodcopy pnpm battle-sweep` — 5-round battles through the real mutations, targeted triggers, unit control and 5th-level spells; report in `<tmp>/battle-sweep/battle-sweep.md`, exit 1 on errors. Template profiles: `--keep-battles` leaves the run's battles (prints the campaign/template ids and the SQL to clean up by hand); before patching a campaign's rules the sweep writes `.superpowers/sweep-restore/<campaignId>.json` and restores it on the next start if the run died (`scripts/sim/battle-sweep/rules-restore.ts`). `--seed <n>` (or `SWEEP_SEED`) makes a run repeatable: dice, minted ids, the clock and the order of unordered reads come from the seed (`battle-sweep/{seeded-random,ordered-reads}.ts`), each step has its own dice. `--dump <dir>` writes `<dir>/<template>.json` (log, checks, final battles and heroes, every change of a system slot, row counts; times and ids normalised), and `pnpm exec tsx --tsconfig tsconfig.scripts.json scripts/sim/battle-sweep/diff-dumps.ts <expected> <actual> [--any-module-path]` prints the differences of two dumps and exits 1 on any; `--any-module-path` reads `data.ext.<module>.<field>` and `data.<field>` of a slot as one place. Comparing a refactoring = the same seed on the same database before and after it. `active-battles-report --expect-idle` exits non-zero while any active scene or `pendingMoraleCheck`/`pendingChoice` pause exists (run before and after a deploy).

## Security headers and CSP

- `next.config.ts` sends on every path: an **enforced** baseline CSP (`frame-ancestors`, `object-src`, `base-uri`, `form-action`, `report-uri` + `report-to`), `Reporting-Endpoints`, `Permissions-Policy` (camera/mic/geolocation/payment/usb denied), HSTS, nosniff, Referrer-Policy. Policies live in `lib/security/csp.ts`.
- The full resource policy (`script-src`, `connect-src` for Supabase/Pusher, `img-src`, ...) is still **Report-Only**. Static pages (`/ops`, `/dev/*`, the prerendered 404 and everything the marketing zone serves) cannot carry a per-request nonce, so they keep `script-src 'unsafe-inline'` in report-only; the landing stays static.
- `proxy.ts` generates a nonce for every dynamic page (`NONCE_PATH_PREFIXES`: the signed-in sections and the four auth screens, which are dynamic because `LocaleScope` reads cookies), forwards it in the request CSP header (Next stamps it on its scripts) and sets `script-src 'nonce-... ' 'strict-dynamic'` on the response, as Report-Only while `NONCE_CSP_ENFORCED` is false. The static Report-Only header is excluded from those prefixes in `next.config.ts` to avoid two policies. The prefixes are repeated as literals in the proxy `matcher`, so `/join/a.png` does not slip past as a static file.
- What holds it: `lib/security/__tests__/nonce-scope.test.ts` (every page under a prefix is dynamic, every dynamic page is under a prefix or in its short exception list, today only the catch-all 404), `proxy-nonce.test.ts` (Next's own nonce parser reads our header in both states of the flag) and `csp-audit.ts`. On a built and running app, `pnpm csp:check <url> [--cookie ...] [--manifest .next/prerender-manifest.json] [paths]` reads real answers and fails on any script without the nonce or a listed hash, on inline handlers and on a second policy for scripts. CI does not build the app, so this one is run by hand (before turning the policy on, and after a Next upgrade).
- Everything the browser talks to is listed in `lib/security/csp.ts` and checked by `lib/security/__tests__/csp-policy.test.ts` (Supabase, media CDN, Pusher and its HTTP fallback, LiveKit, YouTube player, the map catalog on GitHub, `blob:` workers, `data:` images and audio). Stripe needs nothing: Checkout and the portal are redirects. A new external host or a new kind of URL = a source in the policy + a row in that test.
- Inline scripts: only `PALETTE_BOOTSTRAP` and `PLAYER_VIEW_BOOTSTRAP`, allowed by `INLINE_SCRIPT_HASHES`. Their text must not depend on data or on the minifier (values go into `data-*`, no `fn.toString()`); the test prints a mismatch when a script changes.
- No code from strings in the browser (ESLint `no-eval`, `no-new-func`, `no-implied-eval`): formulas go through `lib/utils/common/arithmetic.ts`; Zod runs with `jitless` (`lib/zod/jitless.ts`, the first import of `instrumentation-client.ts` and of every worker that evaluates schemas; it is listed in `sideEffects` of `package.json`, otherwise the bundler drops it); `node:crypto` must not reach client code (its polyfill is ~550 KB and probes `Function`). What is left in the bundle (`Function("return this")` in lodash, decimal.js-light and Next's nomodule polyfills) never runs in a modern browser. No WASM.
- LiveKit call: `LIVEKIT_URL` is read at build time and its `https`/`wss` origins are added to `connect-src`; `Permissions-Policy` sends `camera=(self), microphone=(self)` (see [call.md](call.md)).
- `POST /api/csp-report` is public (IP rate limit own `csp-report` scope, 120/min, 32 KB body cap, logs directive + origin/path + source file only, never query strings; a body over the cap is logged as `dropped`).
- Who a route lets in: `lib/__tests__/route-guards.test.ts` works it out from the code of every `route.ts` and of every module action (AST, `lib/__tests__/helpers/route-guards/`: calls with their arguments, not names in the text) and compares it with `lib/__tests__/route-guards.json`, one line per method: public, signed-in, member, owner or dm, dm, …, `|token <scope>` when an API token is accepted, then the limits and features of the plan. A new route needs a line; a lower level, a lost check or a new token scope fails. Rules that hold whatever the table says: nothing under `campaigns/[id]` below `member`, a short list of public routes, an admin or a secret for admin/cron/ops, a limit check wherever a row counted by a plan is created. A new guard function goes into `GUARDS` of `levels.ts`.
- Ratchet: `lib/__tests__/migrations-rls.test.ts` (every `CREATE TABLE` has `ENABLE ROW LEVEL SECURITY`).

### Turning the nonce policy on

`NONCE_CSP_ENFORCED` stays `false` until production reports are clean.

**Blocked since 2026-12-26:** on Vercel no script carries the nonce (the markup has `nonce: $undefined`), though `next start` stamps them all: the request header set in `proxy.ts` does not reach the render. Enforcing now would break every page under a nonce prefix. First cure it on a preview until `pnpm csp:check <url>` passes there; only then the seven days below start.

**Criterion:** seven days in a row after the release that contains the points above, with at least one real session on each of battle with a map and dice, music from YouTube, a show, a call, the map editor with a catalog import and the compendium import, and no `[csp-report]` line for a page under a nonce prefix that comes from our code. Ours is any line with `blocked-uri=inline` or `eval` whose `source-file` is on our domain, and any host that is found in the repository. Browser extensions (`chrome-extension:`, `moz-extension:`, `safari-web-extension:`, injected hosts unknown to the repository) do not count. A `dropped: body too large` line means the day is unknown, not clean. If the log retention of the Vercel plan is shorter than a week, read the logs daily or attach a drain.

Silence proves nothing until the pipeline is seen working (Chrome delivers reports over HTTPS only, so it cannot be checked on localhost). On the first day open a production `/campaigns` page, run `document.body.insertAdjacentHTML('beforeend', '<img src=x onerror=1>')` in the console and find the `[csp-report]` line in the logs within a couple of minutes.

**Steps:**

1. Set `NONCE_CSP_ENFORCED = true` (and `STATIC_CSP_ENFORCED = true` for the static pages, which keeps `'unsafe-inline'` scripts) and update the tests "stays off until production reports are clean" and "has its own switch for the static policy". The header name and `frame-ancestors` follow by themselves: the proxy header replaces the baseline one from `next.config.ts` on the same response, so `nonceCsp` repeats the baseline.
2. On the built app run `pnpm csp:check` with the manifest and, with a signed-in cookie, the screens of the criterion: every route under a prefix must be `ƒ` (a static page has no nonce, so all its scripts would be blocked).
3. On a preview, hard-reload each screen of the criterion and check the console: no `Refused to ...`. Violations of `vercel.live` come from the preview toolbar and do not exist in production.
4. Release, watch `[csp-report]` with `disposition=enforce` for a day. Rollback = the flag back to `false`.

A policy belongs to the document, and client navigation does not change it, so sign-in and sign-up leave with a full load (`useEmailAuth`); Google sign-in, the e-mail links and sign-out are full loads by themselves. Known limit: from the 404 of an unknown URL a client navigation keeps the static policy until the next hard load.

**What to narrow next**, one directive per release, each through Report-Only first:

1. `media-src`: `https:` -> `https://*.supabase.co` + the media CDN. Tracks and sounds live in Storage, YouTube plays in a frame.
2. `connect-src`: `*.supabase.co` -> the host of `NEXT_PUBLIC_SUPABASE_URL`.
3. `img-src`: `https:` -> Storage, the media CDN and `https://lh3.googleusercontent.com` (Google avatars). Stored icons, portraits and maps are already there, but the forms still accept any `https` image URL, so first copy such images to Storage on save.

## Rate limiting deploy notes

- Upstash Redis `critnest-ratelimit` (free plan, fra1) is provisioned through the Vercel Marketplace and connected to production and preview; it injects `KV_REST_API_URL`/`KV_REST_API_TOKEN`, which `lib/redis.ts` reads.
- Without Redis (not configured, or a Redis error) a scope is **fail-closed** (503 in production) or **fail-open** (per-instance memory limits). Fail-closed are the scopes that spend money or heavy compute: `FAIL_CLOSED_SCOPES` and `FAIL_CLOSED_PREFIXES` in `lib/utils/api/request/rate-limit.ts` (AI, MCP and API tokens, character drafts, session retell, call tokens, imports, publishing, every `-upload` ticket, joining by invite code, checkout, feedback), plus compendium import, which passes `failClosed` itself for its mutations.
- Decision: a Redis outage must not stop a game, so every battle limit (`BATTLE_RATE_LIMITS`: mutations, audio, show) is fail-open in code and needs no variable; `lib/server/battles/__tests__/pipeline-deps.test.ts` checks each scope.
- `RATE_LIMIT_ALLOW_MEMORY=1` switches fail-closed off for **every** scope, so while it is set on production the paid scopes are not protected in an outage either. Battles no longer depend on it: once the release with fail-open battle limits is live, the owner may remove it there.
- Each check that ran without Redis increments `ratelimit.degraded` (`mode=open|closed`); the ops alert rule of the same name (`lib/ops/alert-rules.ts`) warns from 1 and is critical from 20 per 5 minutes. A refusal by a limit is `ratelimit.denied`.
- It never fails closed on Vercel `preview`/`development` (`VERCEL_ENV`) or outside `NODE_ENV=production`.
- **Upload tickets:** every function that issues a signed upload URL calls `limitUploadTicket(userId, scope)` (`lib/utils/api/request/upload-limit.ts`) first; the limits are one table, `UPLOAD_TICKET_LIMITS` (`lib/constants/platform/upload-limits.ts`). `lib/__tests__/upload-ticket-limits.test.ts` follows `createSignedUploadUrl` up its callers, so a new issuer fails unless it first does `const blocked = await limitUploadTicket(…); if (blocked) return blocked;`.
- **Orphaned uploads:** the nightly cron runs `sweepOrphanUploads` (`lib/server/uploads/orphan-sweep.ts`) for `battle-music`, `scene-slides`, `battle-maps`, `soundboard`, `user-dice-images` and the root of the `world-maps` folders (its prefixes and `user-feedback` have their own sweeps). A candidate is a signed-upload name older than 7 days that occurs in no row of any table (`referencedObjectNames`: one search over all tables for the files of all buckets). **It deletes only with `UPLOAD_SWEEP_DELETE=true` (set on production 2026-12-26), otherwise it logs the list:** Storage is shared with local databases, so a file kept for a local copy (`scripts/maps/terrain-backup.ts protect`) looks orphaned in production. All storage steps of the nightly cron run only with `VERCEL_ENV=production`; elsewhere they log a warning and do nothing. Not covered: folders of deleted campaigns, and `user-avatars` (referenced from Supabase Auth).
- **Deleting stored files:** every deletion (maps, terrain, slides, music, sounds, avatars, dice, account deletion, the sweeps) goes through `removeObjects` (`lib/supabase/storage/remove-objects.ts`); `lib/__tests__/storage-deletes.test.ts` refuses a direct `.remove(` on a bucket. Outside production (`isProductionDeploy`, the same check as the cron steps) it logs a warning and deletes nothing, because a database copied from production names the same files. `STORAGE_DELETE=true` opens it where the Storage is not shared; it does not open the nightly sweeps.
- IP limits (`lib/utils/api/request/ip-rate-limit.ts`) trust proxy headers on Vercel only; behind a self-hosted proxy set `TRUST_PROXY=1`, otherwise all clients share one `untrusted-proxy` bucket.

## Request body limits

- `readJsonBody` (`lib/utils/api/request/read-json-body.ts`) reads every JSON body: `parseBody`, content routes, battle mutations and battle records. The default is `BODY_LIMITS.default` (1 MB, `lib/constants/platform/body-limits.ts`); a larger body is 413 `errors.bodyTooLarge` before Zod.
- A route that needs more names its own entry of `BODY_LIMITS`: `parseBody(…, { maxBytes })`, or `maxBodyBytes` on a content resource, a content operation, a character operation or a battle operation. Today these are inline images (hero and draft avatars, campaign cover, artifact icons), battle maps and battle records, `map-background`, `plan-update`, decks, world terrain, location pages, content import and source sync.
- Campaign import: a bundle over 1 MB travels gzipped (`Content-Type: application/gzip`), may unpack to `MAX_BUNDLE_BYTES`; a plain JSON one keeps the wire limit (`lib/server/templates/import/unpack-import.ts`).
- Every list and record of a request schema has a limit: `.max(LIST_LIMITS.…)` (`lib/constants/list-limits.ts`) or `boundedRecord` (`lib/utils/common/records/bounded-record.ts`), both check the size before the entries (zod ≥ 4.6.6). The guard is `lib/__tests__/unbounded-lists.test.ts`, its list with reasons is `ratchets/unbounded-lists-exempt.json`. `parseBody` and `parseInput` parse through `safeParseInput`: a body of more than 20 000 entries stops at the first wrong part, a smaller one gets all its errors. `apiErrorJson` answers with at most 50 of them (`cap-issues.ts`).
- Not covered: Pusher auth and the Stripe webhook read the raw body themselves, so only Vercel's 4.5 MB cap applies.
- Hero and inventory fields are bounded in `lib/server/characters/core/input/input-fields.ts` and `updateInventorySchema`; an inventory item keeps only the keys of `SpecialItem`, so a new stored key goes into the type, `normalizeItems` and that schema together.

## Dependency audit

- `pnpm audit:deps` (CI job `audit`) fails on a high or critical advisory in production dependencies; an exception is `{ id, reason, until }` in `scripts/shared/audit-exceptions.json`.

## Вигляд кубиків (dice style)

`users.dice_style` (JSONB, nullable; `null` = Classic) зберігає `DiceStyle` (пресет, кольори граней, чорнило, матеріал, картинка). Читання тільки через `parseStoredDiceStyle` (`lib/utils/dice-style/parse.ts`, імпортується лише з сервера: тягне zod, тож не експортується з барелю); старий/зіпсований JSON = Classic, не 500. Маршрути `/api/account/dice-style` (GET/PUT/DELETE) + `image/ticket` і `image` (підписаний тікет, публічний бакет `user-dice-images`, 256x256 WebP/JPEG, до 512 КБ, `cacheControl` рік; commit приймає лише URL у `<own userId>/`, старі файли чистяться, видалення акаунта й скидання теж). `GET /api/campaigns/[id]/dice-styles` віддає стилі ДМа й учасників (`CampaignDiceStyles`). Клієнт: `useDiceStyle`/`useDiceStyleDraft`/`useCampaignDiceStyles` у `lib/hooks/account`, UI в `/settings/dice`.

Матеріали: `plastic`, `metal`, `glass`, `stone`, `wood`, `marble`, `nebula`; 12 пресетів у `DICE_PRESETS` (`lib/constants/media/dice-style.ts`, тест контрасту чорнила ≥ 3, Classic — виняток). Нові значення лише розширюють zod-енум, тож старі записи валідні, невідомі дають Classic. Текстури процедурні (без растрових ассетів, egress): `lib/utils/dice-style/surface.ts` (fbm/heightField, `paintSurface` для wood/marble/nebula; поля шуму незалежні від кольору й кешуються LRU на 24 записи, колір лише тонує) → `components/dice/{atlas,atlas-profiles}.ts` → `die-factory.ts` (спільний для бою, вітрини й мініатюр). Бойовий бекенд — комірка 192 px і `transmissionResolutionScale` 0.5 для скла.

Прев'ю в `/settings/dice` — окрема завжди ввімкнена вітрина `components/dice/showcase*.ts` + `DiceShowcase.tsx` (не бойовий `DiceStage`): d20 у центрі, d4/d6/d8 і d10/d%/d12 по дузі, кам'яна платформа, підлога, жарини (three.js), рунічне коло SVG (`RunicCircle`) і дим CSS (`dice-preview.css`). «Кинути ще» крутить кубики на місці до нових значень. Цикл стоїть поза екраном і на прихованій вкладці; `prefers-reduced-motion` — статична поза, кидок без анімації; pixel ratio ≤ min(dpr, 2, 2048/width) (`dicePixelRatio`). Усі три `WebGLRenderer` кубиків (бій, вітрина, мініатюри) відкриває `components/dice/renderer.ts` (`openDiceRenderer`: прозорість, ACES, sRGB, тіні, звільнення контексту; `roomEnvMap` — відбиття). Мініатюри пресетів (`PresetSwatch` → `preset-render.ts`) рендеряться по одній з паузами через 300 мс після монтування, при збої WebGL лишається SVG. Усі модулі з `three` — у `DICE_THREE_FILES` (`eslint.config.mjs`), лише в лінивих чанках.

## Ігровий годинник, Ч10b

`GAME_CLOCK_EVENT = 'game-clock'` з payload `GameClockEvent { campaignId, gameMinutes }` летить на `private-notify-<userId>` ДМа й усіх учасників (`publishGameClock` через `publishToUsers`, патерн `after()` з `notify.ts`). Клієнт — лише `useNotificationsSync`: `setQueryData(campaignKeys.clock(id))` без рефетчу й точкова інвалідація кешованих листів персонажів, де є прострочений запис (`hasExpiredSheetEffects`); `notificationKeys` не чіпаються. Маршрути: `GET/POST /api/campaigns/[id]/clock` (POST лише ДМ, `minutes` 1..43200), `GET /dm-requests`, `PATCH /dm-requests/[logId]` (сповіщення `dmRequest`/`dmAnswer`), `DELETE .../sheet-effects/[entryId]`. Міграція `20261230000000_game_clock_sheet_effects` лише додає колонки `campaigns.gameMinutes` і `characters.sheetEffects`.

## Бандл: заміри й правила (2026-12-09)

Метод: `NEXT_DIST_DIR=.next-build VERCEL=1 NODE_OPTIONS=--max-old-space-size=8192 pnpm exec next build`, далі для кожного `server/app/<route>/page_client-reference-manifest.js` береться `entryJSFiles` і сумується gzip чанків (разом із ~118 KB спільного). Суми «приписаних частин» з `next experimental-analyze` НЕ є first-load: вони рахують усі чанки маршруту, у тому числі ліниві (так з'явились хибні «wfrp 360 KB, fx 314 KB, grid/layout 87 KB, api-errors 51 KB» для списку юнітів; реально там wfrp ~19 KB, fx немає, `api-errors.ts` ≈ 9 KB gzip, `grid/layout.ts` ≈ 4 KB).

Правило: сторінка не імпортує eager UI-корінь `@/components/systems/registry`; форму створення системи бере клієнтський `SystemDraftForm` під `SystemGate`, а наявність форми сервер вирішує через `ruleSystemOf(rules).creation`.

| Роут | До | Після |
|---|---|---|
| `campaigns/[id]/character/new`, `character/draft` | 604 | 208 |
| `campaigns/[id]/dm/characters/new` | 601 | 199 |
| `dm/units` | 254 | 254 |
| `dm/spells` | 255 | 253 |

**Бюджет JS на маршрут** (W9 О2): після `next build` — `pnpm route-js --check` (КБ gzip first-load кожного маршруту з `.next/diagnostics/route-bundle-stats.json`; інша тека збірки — `--build <dir>`). `ratchets/route-js-budgets.json` тримає запас 3 % і лише спадає: `--write` опускає, ріст — тільки з `--allow-growth "<причина>"`. У CI немає (CI не збирає застосунок, а збірка там коштує грошей): запускати після локальної збірки перед кожним релізом — крок у «Перед релізом» ([VERCEL.md](../VERCEL.md)). Цифри 2026-12-25: бій 803, редактор мапи 699, список юнітів 474, артефактів 464, заклинань 457, вхід 349.

Правила першого завантаження стереже `lib/hooks/__tests__/client-entry-imports.test.ts`: списки бібліотек не тягнуть ядро імпорту, рушій ходу, форми (`lib/hooks/{units,races,artifacts}/form`, `content-import/transfer`) і реєстр ефектів; `MapDmTools` ліниві й лише для ДМ (`LazyMapDmTools`); модель картки заклинання (zod-схема) не входить у бій, редактор мапи й список юнітів. Картки здібностей друкують готові сегменти через `lib/hooks/abilities/text` (`useSegmentText`); `useAbilityText`, який сам описує ефект, тягне реєстр із виконанням і потрібен лише формам.

## Скелетони завантаження (2026-12-09)

Route-скелетон повторює структуру реальної сторінки (ті самі grid-класи, розміри карток, ширина `GroupRail` 19rem), щоб при приході даних не було стрибка. Спільний набір: `components/common/skeleton/` (`Bone` — єдиний носій `ds-skeleton`, `SkeletonPage` — `HudPage` + `role=status` з підписом `common.loading.*`, `CatalogSkeleton`/`GroupHeaderSkeleton`, `PageHeaderSkeleton`, `ContentListSkeleton`, `FormPageSkeleton`); сторінки зі спільним лейаутом ділять один компонент у `components/<domain>/skeleton/`. Скелетони — серверні компоненти без хуків (крім `useTranslations`). Повноекранні сцени (бій, підготовка, світ) повертають `null` з `loading.tsx`. `LoadingState` (`rows`/`cards`/`form`) — лише для даних усередині сторінки. Гард `route-loading-coverage` вимагає `loading.tsx` на кожній сторінці під `campaigns/[id]`; кожен скелетон має render-тест із лічильниками `data-slot`.

Асинхронні layout-и `[id]` і `dm` зупиняються вище `loading.tsx` дочірніх сторінок, тож при вході в розділ зовні спрацьовує їхній власний `loading.tsx`. Тому `[id]/loading.tsx` і `dm/loading.tsx` — клієнтські диспетчери: за `usePathname()` вони обирають скелетон цільового маршруту (таблиця в `dm/dm-route-skeleton.tsx`, сцени дають `null`). Новий маршрут під `dm` = скелетон + `loading.tsx` + рядок у цій таблиці (розділ модуля `/system/<section>` — лише рядок), інакше при вході зовні покажеться `GenericPageSkeleton`.

## Збереження редакторів

Механізмів три, інших немає. Новий редактор бере один із них і ставить `useUnsavedChangesGuard`.

| Що редагується | Механізм | Хто |
|---|---|---|
| Документ із лічильником версії, що зберігається сам | автозбереження: `draft-machine` (`useDraftMachine`, `useVersionedDraft`) | сторінки й граф сценарію, локації світу |
| Цілий документ із версією, кнопка «Зберегти» | `useManualSave`; із вікном конфлікту — `useDocumentSave` | мапа, терен (банер замість вікна), колоди, дерево навичок |
| Поля запису без версії, кнопка «Зберегти» | `useContentSave`: тіло несе лише змінене й `_base` (відбиток значення, над яким правили) | контент кампанії, герой, правила кампанії, план бою, профіль виду |

- **Одне питання про конфлікт** (`useConflictChoice`): предмет задає заголовок і опис, відповіді завжди ті самі («Лишити мої зміни» / «Взяти чужі», `common.confirm.mine/theirs`). Закрили без відповіді — нічого не записано, правки лишаються.
- **Одна перевірка на сервері для `_base`:** `assertUnchanged` (`lib/server/content/assert-unchanged.ts`) відповідає 409 з полями, які змінили деінде. Запит без `_base` (API-токен, асистент, імпорт) перезаписує, як раніше.
- Правила порівнюються розділами (`editViewOf`: власні стани пишуться окремо), план бою — цілим списком тригерів, герой — полями тіла проти рядка, яким його читає `GET` (`characteristics` із журналом підвищень зливає сам сервер).
- **Вихід** (`useUnsavedChangesGuard`): посилання й закриття вкладки; `keeps` — сторінки того самого редактора (конструктор правил). Діалог, що тримає чернетку, питає перед закриттям (план бою на панелі ДМ).

## Ручне збереження (кнопка «Зберегти»)

Редактор бойової мапи, колоди, терену й дерева навичок зберігають через `useManualSave` (`lib/hooks/common`): `save({ send, accept, landed?, repeats? })`, `rebase(versions)`, `conflict`.

- Записи йдуть по одному в черзі, кожен від версій, які лишив попередній. Версії не йдуть за рефетчем: зміна з іншої вкладки лишається 409.
- **Втрачена відповідь** (мережа або 502+, `isRefused` = false). Сервер мапи знає `saveId`, тож запит повторюється перед наступним записом. Решта серверів його не знають: такий запис має `landed()`, яке після 409 читає збережене й каже, чи це наш власний запис; повторно старе не шлеться.
- **Вікно конфлікту** (`useConflictChoice`): «Лишити мої зміни» — `rebase` і повтор, «Взяти чужі» — відкрити збережене, Esc чи клік повз — нічого не змінюється, правки лишаються. У терену замість вікна банер із тими самими двома кнопками.
- «Незбережено» (`dirty`) рахує сам редактор зі своєї чернетки: правка під час запису лишається незбереженою.
- Дерево навичок не має колонки версії: клієнт шле `expected` = `treeVersion(skills)` (`systems/skilltrees/rules/tree-version.ts`), сервер під замком кампанії порівнює зі збереженим і відповідає 409. Запит без `expected` (старий клієнт, імпорт із файлу, API-токен) перезаписує, як раніше.
- Новий редактор із ручним збереженням додає рядок у спільну таблицю `lib/test/manual-save-table.ts` (`itSavesByHand`).

## Типи й тести: памʼять

`pnpm typecheck` (`scripts/shared/typecheck.ts`) перевіряє одну програму з `tsconfig.json` пʼятьма частинами по черзі, кожна в окремому процесі з купою 6 ГБ; у CI це матриця з пʼяти job. Один процес `tsc` на весь проєкт потребує понад 7 ГБ: pre-push лишає його з купою 12 ГБ. Скрипти `test`, `test:run`, `test:changed`, `test:related` запускають node з купою 8 ГБ, інакше головний процес vitest падає з OOM після підсумку.

## Product events (Google Tag Manager)

`trackEvent` (`lib/analytics/events.ts`) sends `sign_up` (`method`: `email`/`google`) and `campaign_create`. It does nothing without `NEXT_PUBLIC_GTM_ID` or the cookie `cn_consent=granted`, which the marketing site's banner writes. GTM loads with the first event, not on page load, and gets only the first path segment as `page_location`: full URLs hold invite codes and tokens. A sign-up followed by a redirect travels in the short-lived cookie `cn_signup` (`markGoogleSignUp` in the auth callback, `rememberSignUp` in the form) and is reported by `PendingSignUpEvent` on the next page.
