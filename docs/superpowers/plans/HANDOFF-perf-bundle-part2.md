# Handoff: bundle remainder + final live check

Worktree `/Users/silentfox/Work/dnd-tracker-perf`, branch `perf/bundle-transitions-skeletons`, commit `bf020b102` (local, not pushed). Plan: `~/.claude/plans/lexical-jingling-hammock.md`.

## Done (bf020b102)
- `pnpm analyze` (next experimental-analyze --output), `optimizePackageImports` (tiptap, recharts).
- `LazyRichPageEditor`, lazy `ScenarioAiPanel`, direct imports instead of `@/components/ai` barrel.
- 47 `loading.tsx` via `components/common/states/createRouteLoading.tsx`, `LoadingState` variants grid/table/profile, guard `lib/__tests__/route-loading-coverage.test.ts`.
- `.page-transition` on motion tokens + reduced-motion guards.

## Baseline (first-load gzip incl. ~118KB shared; from `.next-x` of another branch, so approximate)
campaigns 330, overview 350, units/spells 370, world 575→406, battle 715→637, character 510→521, scenario 570→546 (KB, shared included).
Method: `server/app/(app)/<route>/page_client-reference-manifest.js` → `entryJSFiles`, gzip each chunk (`NEXT_DIST_DIR=.next-build VERCEL=1 NODE_OPTIONS=--max-old-space-size=8192 pnpm exec next build`; plain build OOMs/typechecks pre-existing errors). Per-source breakdown: `.next/diagnostics/analyze/data/**/analyze.data` (JSON after `{"sources"`).

## Next session: remaining bundle
1. `CampaignSystemGate` (`system-layout.tsx`) installs UI of the composition's modules for all of `campaigns/[id]`: `systems/wfrp` ~360KB gz, `systems/d20` ~107KB reach plain list pages. Make module UI load per composition/route (respect registry rules in `docs/architecture/rule-systems.md`, `system-install-entries` test).
2. `lib/constants/api-errors.ts` (~51KB gz) pulled by client `lib/utils/battle/**`: return error keys from utils, map at the boundary (i18n rule).
3. `lib/utils/battle/grid/layout.ts` (~87KB gz) reached via `lib/schemas/map-art.ts` and battle-map hooks: find the chain to a units list page, split geometry from schema.
4. `components/fx` ~314KB gz on a units list page: check why it is not lazy outside battle.
5. Re-measure with the same method; record numbers in `docs/STATUS.md` and `docs/architecture/` (platform/perf note).

## Open from part 3
- Shell flash: loading skeletons have no nav chrome (shell is rendered per page). Option: static shell frame skeleton.
- View Transitions deferred (React 19.2 has no stable `ViewTransition`).

## Final step (user asked for it only when everything is ready)
Live browser check on `next start -p 3000` (`RATE_LIMIT_ALLOW_MEMORY=1`, build from this branch): owner logs in inside the extension window; subagent (Sonnet) checks navigation with Fast 4G throttle, skeletons, transition, reduced-motion, tavern/parchment, uk/en, lazy editor/AI panel open correctly. Then `/simplify`, update docs, full `pnpm test:run` once, ask before any push.
