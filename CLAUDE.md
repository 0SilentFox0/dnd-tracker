# CLAUDE.md

Rules, layering and gotchas only; subsystem details live in `docs/architecture/` (index: `docs/architecture/README.md`), current work in `docs/STATUS.md`. Path-scoped rules load on demand from `.claude/rules/` (`components.md` for UI, `db-deploy.md` for DB/Vercel).

## Project

D&D 5e combat tracker — Next.js 16 (App Router) + React 19 + TypeScript (strict) + Prisma 6 + PostgreSQL via Supabase + Pusher for real-time. Package manager: **pnpm** (`pnpm@9.15.5`, `pnpm install --frozen-lockfile` is enforced on Vercel).

The README, ARCHITECTURE.md, and most in-repo docs are written in Ukrainian. Match the existing language when editing existing docs/comments; new code identifiers stay English.

## Commands

Scripts are in `package.json` (many one-off ops in `scripts/` via `tsx` — check there before writing new tooling). Worth knowing:

```bash
pnpm test:run path/to/file.test.ts   # single file; -t "name" filters by test name
pnpm test:changed [main]             # only tests affected by uncommitted changes / the branch vs main
pnpm test:related lib/a.ts lib/b.ts  # only tests that import these files
pnpm exec prisma migrate dev --name X  # create + apply a migration locally
pnpm hooks:install                   # pre-push hook (cycles + ratchet tests + tsc, ~1 min); ratchet `--write` refuses growth without `--allow-growth "<reason>"`
```

## Working on a feature

- **Reuse before writing.** Before a spec/plan, search `lib/utils`, `lib/hooks`, `components/common`, `components/ui`, `components/hud` and `lib/utils/api` for an existing solution, and list in the spec what is reused (and why something new is needed). Duplication here comes mostly from parallel sessions solving the same thing twice.
- **End of branch:** run `/simplify` on the branch diff (besides the review), then update the touched `docs/architecture/*.md` and `docs/STATUS.md`.
- **Worktrees:** when a task is fully done (branch merged, tree clean, no server running from the folder), remove its worktree in the same session: copy its `.superpowers/sdd/<run>` notes to the primary folder, then `git worktree remove <path>`. Commits that are not merged stay on the branch and are named to the owner. The primary `dnd-tracker` folder always stays.
- **Specs/plans:** active ones in `docs/superpowers/{specs,plans}`; when the feature is merged, `git mv` them to `docs/archive/superpowers/` in the merge commit.
- **CRUD routes**: the shared factory exists (`lib/server/content/{define-resource,content-routes,service}.ts`, resources in `lib/server/content/resources/`); the `ContentKind` routes (`units`, `races`, `classes`, `feats`, `backgrounds`, `careers`, `spells`, `main-skills`, `skills`, `artifacts`, `artifact-sets`, `tracks`, …) run on it. New content CRUD = a resource + schema, not a hand-written `route.ts` body; CRUD outside `ContentKind` (`acquaintances`, `decks`, `maps`, …) is still hand-written, keep its logic in schemas/helpers.
- **D&D rule constants** (abilities, alignments, spell slots, hero scaling, critical effects, artifacts) live in `lib/constants/` — reuse before adding.

## Architecture

### Layering (request flow)

1. **`app/(app)/campaigns/[id]/...`** — pages. Server component (`page.tsx`) fetches/forwards data, then renders a `*-client.tsx` (or `page-client.tsx`) marked `"use client"` for interactive UI. DM-only pages live under `app/(app)/campaigns/[id]/dm/`.
2. **`app/api/campaigns/[id]/...`** — route handlers. `route.ts` stays thin: Zod validation, session check, then delegate to a sibling handler/helper file (e.g. `patch-character.ts`, `create-draft.ts`). Shared helpers in `lib/utils/api`: `parseBody(schema, req)` (400 on malformed JSON or a Zod error), `loadOwned(query, campaignId)` (404/403 for entities of another campaign), `requireCampaignAccess`/`requireDM` (`isDM` on the result), `errorResponse` — every error is `{ error: string, issues? }` with the Ukrainian texts from `lib/constants/api-errors.ts`.
3. **`lib/api/<domain>.ts`** — thin client wrappers (`get`/`create`/`update`/`delete`). Components and `app/**` never import `@/lib/api/*` or call `fetch` (ESLint-enforced): loading, mutations and non-trivial logic live in hooks; a component calls a hook and renders.
4. **`lib/hooks/<domain>/`** — TanStack Query hooks and form/state hooks per domain. Each domain folder has an `index.ts` barrel; import from the folder, not deep paths. Query keys are factories in the domain's `keys.ts` (`spellKeys.list(campaignId)`, kebab-case names) — never inline arrays.
5. **`lib/utils/<domain>/`** — pure domain logic (esp. `battle/`, `abilities/`, `spells/`). Tests sit in sibling `__tests__/` folders.

6. **`systems/<id>/`** — a rule base, module (`addon`, `requires` its base) or preset (base + modules); a campaign plays a composition `{ key, modules? }`, core sees only `ruleSystemOf(rules)` and never a module directly. A folder (`meta.ts`, `index.ts`, `rules/`, `server/`, `ui/`, `hooks/`, `api/`, `constants/`, `__tests__/`) follows the same layering inside (`rules` = utils, `ui` = components, `hooks`, `api`). Core reaches it only through the generated roots (`lib/utils/rules/systems/{meta,registry}.ts`, `components/systems/registry.ts`, `lib/server/systems/registry.ts`, the two ability-effect roots, `scripts/templates/systems/index.ts`); after adding a folder run `pnpm systems:index`. Any other `@/systems/*` import is an ESLint error unless listed in `ratchets/system-imports-exempt.json`.

UI layers and the core-UI kit for systems: `docs/architecture/ui-layers.md` (ESLint `ui-layers/zone`).

New endpoint = route → `lib/api/<domain>.ts` → hook → `types/<domain>.ts`. Cross-domain types: `@/types/<domain>` (no barrel); prefer an existing domain file over a new one.

### Cross-cutting rules

- **`lib/db.ts`** — singleton `PrismaClient` (`withSafePoolLimits` adds `connection_limit`). Always import `prisma` from here, never `new PrismaClient()`.
- **Auth/platform** ([platform.md](docs/architecture/platform.md)): server session = `getClaims` (`lib/auth.ts`, `requireAuth`), `getUser` only where fresh email/metadata are written; Supabase `client.ts` from client code, `server.ts` from server; fonts are self-hosted (`next/font/google` is banned); Pusher via `lib/pusher/{server,client,channels}.ts`; first-HTML data via `PrefetchedQuery`.
- **Systems registry:** lookup (`lookup.ts`, no entries) ≠ install (eager root `registry.ts`); a module that first enters a route graph and calls `*Of` must have a root in that graph (`system-install-entries` test), else `SystemNotInstalledError`. `lib/utils` never imports `lib/server` (ratchet `utils-no-server-imports`).
- **Egress is a hard constraint** (Supabase free tier): prefer deltas over refetches, keep polling slow, images through `next/image`.
- **Alias:** `@/*` → repo root; always `@/lib/...`, never `../../`. Cycles are checked by `pnpm cycles` (ratchet `ratchets/import-cycles-baseline.json`, enforced in `test:run`; ESLint `import/no-cycle` is off) — fix cycles, don't work around them.

### Subsystems — rules that must not be broken

Details in `docs/architecture/`; read the file before changing the subsystem.

- **Battle** ([battle.md](docs/architecture/battle.md)): every battle route = Zod schema + `runBattleMutation` (`lib/server/battles/run-mutation.ts`, pure engine in `lib/utils/battle/pipeline/`) + `<action>-mutation.ts` in `lib/server/battles/mutations/<action>/` with pure engine code. Anything writing `battle_participants.snapshot` must write `snapshotHash` too. Turn advance only through `lib/utils/battle/turn/advanceTurn`. Damage → `applyDamageConsequences` right after the primitive; effect removal via `removeEffects`. Responses are deltas (`ClientBattleDelta`), not full scenes. Server rules in `lib/utils/battle/`, UI in `components/battle/`.
- **Balance** ([balance.md](docs/architecture/balance.md)): no difficulty setting; setup UI and battle start call the same `computeFairScaling`.
- **Map modes** ([map-modes.md](docs/architecture/map-modes.md)): core never imports a mode directly (ESLint); a new mode = folders + registry rows.
- **Abilities** ([abilities.md](docs/architecture/abilities.md)): engine reads bonuses only via `collectModifiers`/`runAbilities`, the `abilities` column only via `lib/utils/abilities/read.ts`.
- **Show/music** ([show.md](docs/architecture/show.md)): `campaign_shows` rows are never deleted, `seq` only grows.
- **AI** ([ai.md](docs/architecture/ai.md)): the provider key never leaves the server (no logs/errors/responses); scenario changes only via `assistant_intents` + the DM's confirmation (stored `ai_proposals` rows are only finished); a new tool = file in `lib/ai/tools` + row in `AI_TOOLS` (serves both chat and `/api/mcp`).
- **Rule systems** ([rule-systems.md](docs/architecture/rule-systems.md)): the core names neither a system nor a module — no `=== "wfrp"`, no `kind` checks; module state lives in `ext[<module>]` of the base's participant slot; `DEFAULT_RULES` is a test fixture only; ask the registry (`ruleSystemOf`/`systemUiOf`/`systemServerOf`) or read a slot (`SystemSlot`/`defineSlot`). The ratchet files `ratchets/system-imports-exempt.json` and `ratchets/system-literals-exempt.json` only shrink (regenerate with `pnpm exec tsx scripts/shared/system-ratchet.ts --write`); a new base or module must pass `lib/__tests__/system-contract.test.ts` and the `d6pool` level (`lib/__tests__/d6pool-battle.test.ts`).
- **Terrain** ([terrain.md](docs/architecture/terrain.md)): scene is written only via saveTerrain (optimistic sceneVersion); battle mechanics from masks only via deriveTerrainMechanics; masks are never served to players.
- **Billing** ([billing.md](docs/architecture/billing.md)): limits and features are checked only via `lib/server/billing/entitlements` (`assertLimit`/`assertFeature`, the DM's plan for a campaign); plan data lives only in `lib/constants/platform/plans.ts`; the Stripe webhook always refetches the subscription; downgrade never deletes data.
- **Onboarding** ([onboarding.md](docs/architecture/onboarding.md)): checklist progress is derived from DB facts, never stored; `user_onboarding_flags` holds only dismissed/seen keys. A user-facing feature adds an entry to `lib/onboarding/whats-new.ts` plus `whatsNew.<id>` keys in both `messages/*/whatsNew.json` and adds or updates its help article (`lib/onboarding/help/areas/`, texts in both `messages/*/help.json`, shots via `pnpm help:shots`); a new screen also gets a hint.
- **i18n** ([i18n.md](docs/architecture/i18n.md)): `uk`/`en` via `next-intl`, texts in `messages/<locale>/<ns>.json`. Non-React code returns keys, translation happens at the boundary (`t()`, `getTranslator`, `translateIssue`); all of the code is under ESLint (Cyrillic forbidden) except the ratchet list in `ratchets/i18n-exempt.json`; tests check keys; the root layout reads no cookies/headers (landing stays static).

## Database & deployment

Full gotchas are in `.claude/rules/db-deploy.md` (loads when touching `prisma/`, `scripts/`, `vercel.json`). The ones that must never be forgotten:

- Migrations are **expand-only** and every `CREATE TABLE` also needs `ENABLE ROW LEVEL SECURITY`.
- They run only in production builds from `main`; never remove the placeholder URL in `scripts/vercel-build.mjs`.
- Vercel `DATABASE_URL` = pooler (6543); `DIRECT_URL` (5432) only for DDL/backups.
- **Build CPU minutes cost money** (every push to `main` = a production build). `git push origin main` only when an epic is fully closed or the owner says an explicit "yes"; merging to local `main` is fine. Before pushing a feature branch (it triggers a preview build) ask whether a preview is needed. `scripts/vercel-ignore.mjs` skips docs-only commits; `next build` skips tsc on Vercel (CI + pre-push run it).

## Testing

- **Don't run the full suite after every step** (~25k tests, ~2–3 min on 12 cores, heavy CPU). While working — `pnpm test:changed` / `pnpm test:related <files>`; the full `pnpm test:run` once before merge/push (and in a subagent-driven run — once at the end, not per task). Fall back to the full suite when changing `vitest.config.mts`, `vitest-setup.ts`, shared test helpers, or `package.json` deps — the module graph can't see those.
- **Lint per folder.** While working: `pnpm exec eslint --fix <touched files>`, or `pnpm lint:dirs [--changed [base]] [dir...]` (sequential per top-level folder, cached in `.eslintcache`). `import/no-cycle` is replaced by `pnpm cycles` (~1 s; baseline ratchet also runs in `test:run`). A plain repo-wide `pnpm lint` stays available but is heavy: check `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"` first and never run two heavy jobs in parallel; a lint/test process running > ~5 min is hung — kill it and rerun narrower.
- **Cyrillic comments** are a ratchet: `ratchets/cyrillic-comments-exempt.json` (`{ file: count }`, only shrinks; `pnpm ratchet:cyrillic-comments [--write]`, test `lib/__tests__/cyrillic-comments.test.ts`) — write new comments in English only.
- **Vitest projects** (`vitest.projects.ts`, classified by file content): `unit` (node) and `dom` (happy-dom) run with `isolate: false` — one module graph per worker, the systems registry installed once by `vitest-setup.ts`; any file with `vi.mock`/`doMock`/`unmock`/`hoisted`/`resetModules`/`importActual` or a `process.env` write goes to `isolated` (fresh graph per file, **no** registry: a test that reads rule systems imports `@/lib/test/install-systems`); fake timers, `stubGlobal`/`stubEnv` and `spyOn` are undone by setup `afterAll`, so they don't force isolation; real translations = `enableRealIntl()`, never `vi.unmock('next-intl')`; repo-wide guards are listed in `RATCHET_TESTS` (`ratchets`, skipped by `test:changed`/`test:related`, run by `pnpm test:ratchets` and pre-push). Shared-worker tests must not leak global state (restore env with `delete`, not `= undefined`; prototype/`navigator` patches restored in `afterEach`).
- **Vitest** runs `environment: "node"`; UI tests needing a DOM put `// @vitest-environment happy-dom` at the top. Tests live in sibling `__tests__/` folders (no top-level `tests/`).
- Coverage target is `lib/**/*.ts`: `pnpm test:run --coverage`.
