# Handoff: structural skeletons (YouTube-style)

Worktree `/Users/silentfox/Work/dnd-tracker-perf`, branch `perf/bundle-transitions-skeletons`, local `main` = `c02f43d01` (fast-forwarded, NOT pushed; `main` is 36 commits ahead of `origin/main`, 31+ of them other epics' unpushed work: ask before any `git push origin main`). Do not touch the primary checkout `/Users/silentfox/Work/dnd-tracker` (other branch, uncommitted work). Do not touch `tsconfig.json`. Talk to the user in Ukrainian; minimal English comments.

## Owner's requirement
A skeleton must mirror the real page: repeated elements and the real structure, like YouTube (rail + grid of cards, hero + stat block + panels), not one generic wrapper reused on every screen. Full-screen scenes (battle, battle prep, world map) get NO route skeleton: `loading.tsx` returns `null` there (done, `c02f43d01`), the page backdrop shows. A data-level skeleton inside a page (e.g. the allies/enemies roster on the battle prep screen, `TeamSkeleton`) is wanted.

## Now (to be replaced)
- 8 generic variants in `components/common/states/LoadingState.tsx` (`rows cards list detail form grid table profile`), wrapped by `createRouteLoading` (`components/common/states/createRouteLoading.tsx`, HudPage + variant + `common.loading.*` label); ~45 one-line `loading.tsx` under `app/(app)/campaigns/**`; guard `lib/__tests__/route-loading-coverage.test.ts` (every page has a loading.tsx in itself or an ancestor below `[id]`). Skeleton primitive: `ds-skeleton` class.

## Plan
1. Reuse first: real layouts to mirror live in `components/units/list/*` (group rail + cards), `components/spells/**`, `components/units/page/*` (hero, facts grid, panels), `components/rich-page/**`, `components/hud/page`, campaign overview, character sheet. Build skeletons from the same layout primitives (same grid classes, same card dimensions, `GroupRail` width) so there is no jump when data arrives.
2. Priority order: units list, spells list, unit page, spell page, campaign overview (`campaigns/[id]/loading.tsx`), character sheet, characters list, then the rest of the DM lists (races/classes/feats/artifacts/backgrounds), forms (`new`/`edit`), scenario/journal/show. Pages sharing a layout share one skeleton component in `components/<domain>/skeleton/`, repeated card/row count taken from the real default page size.
3. Keep `createRouteLoading` only as the HudPage frame (or drop it); retire the generic variants that end up unused; keep `route-loading-coverage` green.
4. Respect: no cyrillic in code, i18n labels via `common.loading.*` (sr-only/aria label), reduced-motion guards on shimmer (already in `ds-skeleton`), both themes (tavern/parchment), no backgrounds for gold (premium-design rule).
5. Tests: each new skeleton gets a render test (counts, `data-slot`s), keep the coverage guard.

## Verification (owner's rules)
- Per touched area: `pnpm exec eslint --fix <files>`, `pnpm test:related <files>`, `pnpm cycles`; tsc: `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit` (pre-existing errors in scripts/srd, systems/d20/__tests__, systems/opportunity/__tests__, lib/utils/battle/spell/case.test.ts and lib/utils/battle/spell/cast/__tests__/weapon-override.test.ts are not ours).
- Full `pnpm test:run` once before merge. `/simplify` with 1-2 agents on the branch diff. Update `docs/STATUS.md` and the perf note in `docs/architecture/platform.md`.
- Live check: `NEXT_DIST_DIR=.next-build VERCEL=1 NODE_OPTIONS=--max-old-space-size=8192 pnpm exec next build`, then `NEXT_DIST_DIR=.next-build RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3000` (background). Local DB: `docker start dnd-tracker-db-1` (prodcopy on 54322; `.env.local` of the worktree points to it). The owner logs in inside the Chrome-extension window; a Sonnet subagent drives the browser (never types passwords, never submits forms). Useful ids: 5e campaign `cmvs6bwhb0001eyice69s0db8`, WFRP `cmwcmmnop0001eyg084kil4rs`, HOMM5 `cmuylhk0c0001ia06lg5eommv` with prepared battle `cmw7tmwu60001k107ais14kl0`. To catch a skeleton, throttle (Fast 4G) or poll every 50 ms around `next.router.push`; hard reloads are too fast to see it.
- Say plainly what was not verified (themes, narrow width, uk/en, reduced-motion, throttled cold load).

## Pitfalls learned
- `.battle-hud > :not(.fixed) { position: relative }` (components/battle/hud/battle-hud.css) overrides `absolute` on direct children; wrap in a `relative h-0` div.
- `next experimental-analyze` per-source sizes sum ALL route chunks including lazy ones: not first-load; use `entryJSFiles` from `page_client-reference-manifest.js` (scripts: scratchpad `all.mjs`, method in `docs/architecture/platform.md`, "Бандл: заміри й правила").
- Context hygiene: stop at ~150k tokens, update this handoff, start a new session; implementers on Sonnet, Opus only for final review.
