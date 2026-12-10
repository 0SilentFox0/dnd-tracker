# Effect registry budgets, round 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Sonnet implements, one dispatch per task group below, never parallel; one final Opus review. Steps use checkbox syntax.

**Goal:** Measure combined i18n levers and, only if the gate passes, cut edit-route i18n by >= 12 KB uk; try OpenAPI B.2; document headroom options; verify p12 compatibility; finish docs and local merge.

**Architecture:** Task 0 is a throwaway measurement. A human gate decides whether Task 3 is built. Everything else is independent of the gate. Continues the Task 6 design of `2026-12-10-effect-registry-budgets.md` (manifest `KIND_TEXT_PATHS`, `splitKindTexts`, `loadMessages` opt, static `kind-texts` route, hook, scope component).

**Tech Stack:** Next.js 16, next-intl, TanStack Query, Vitest, gzip via `node:zlib`.

**Spec:** `docs/superpowers/specs/2026-12-10-effect-registry-budgets-design.md` (section "Addendum 2026-12-10 (round 2)"); spike data in `...-spike.md`.
**Worktree:** `/Users/silentfox/Work/dnd-tracker-effect-budgets` only (node_modules is a symlink, do not touch). Primary checkout is off limits.

## Global Constraints

- Core names no system/module; Cyrillic only in `messages/`; new comments English, minimal; files <= 500 lines.
- Ratchets only shrink (`route-budgets.ts`, `OPENAPI_MAX_CHARS`, `schemaToolChars`, `ratchets/*`); never raise a limit without an explicit owner "yes".
- No `fetch` / `@/lib/api/*` in components; hooks in `lib/hooks/<domain>/` with `index.ts` barrel and `keys.ts` factory.
- First HTML never flickers and never shows a raw key; fallback is `abilityRegistry.unknownEffect`.
- Agents do not run the full suite: point tests (`pnpm test:run <file>`, `pnpm test:related`) only; one full `pnpm test:run` at the end (known failing on main: `components/choices/editor/__tests__/og.test.tsx` and `SkillsField.dialog.test.tsx`).
- Lint per touched file (`pnpm exec eslint --fix <files>`); never repo-wide. Never run two heavy jobs at once.
- Commit as the verified GitHub email; no push. Commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- A namespace read only via a runtime-built key or a validation-issue key: must still resolve on the four edit routes (no raw keys in uk and en).
- A component imported lazily on an edit route that reads a dropped namespace.
- Non-spells routes (battle, character sheet, units list) still load the full unsharded scope.

---

### Task 0: Measurement (throwaway, no code kept)

**Files:** scratch script in the scratchpad dir only (not committed); result appended to `docs/superpowers/specs/2026-12-10-effect-registry-budgets-spike.md` as section "Round 2 measurements".

**Interfaces:** Produces a table: lever -> KB saved (uk/en gzip) per route for `[id]/dm/spells/[spellId]/edit`, `[id]/dm/spells/new`, `[id]/dm/units/[unitId]/edit`, `[id]/dm/units/new`.

- [ ] **Step 1:** Reproduce the spike method (`gzipSync(JSON.stringify(trimWhatsNew(await loadMessages(locale, ns))), {level: 9})`, namespaces = union of the layout chain like `lib/i18n/__tests__/scope-size.test.ts`). Confirm the baseline equals `route-budgets.ts`.
- [ ] **Step 2:** Measure each lever by deleting subtrees from the loaded messages and regzipping the whole route: (a) rare kind/flag subtrees (CORE_KINDS/CORE_FLAGS from the spike); (b) `abilityEditor.fields`/`flags` + `editors.*` pieces not needed by one edit route; (c) `abilityRegistry.summary` non-kind part (`conditions`, `triggers`) and `abilityRegistry.options`/`triggers` if only the view panels read them; (d) reader audit of `characterSheet` and `abilityDisplay`: grep which top-level keys are read under `components/spells/**`, `components/units/**`, `components/abilities/**` and measure the removable remainder. Report each lever alone and the combination (not the sum of standalones).
- [ ] **Step 3:** Append the table and a verdict line "combined = X KB uk on the pilot route, gate 12 KB: PASS/FAIL" to the spike report. Commit docs only: `docs(spike): round 2 i18n measurements`.
- [ ] **Step 4: STOP.** Report the table to the owner. Task 3 starts only after the owner's decision.

### Task 1: OpenAPI B.2 dedupe (independent of the gate)

**Files:** Modify `lib/server/content/json-schema.ts`, `lib/server/content/factor-one-of.ts` (existing `factorOneOf`); tests `lib/server/content/__tests__/{factor-one-of,openapi}.test.ts`; limit `lib/server/content/__tests__/openapi-limit.ts` (`OPENAPI_MAX_CHARS`, currently 233_700).

**Interfaces:** Consumes existing `toJsonSchemas`, `factorOneOf`, `OPENAPI_MAX_CHARS`. Produces a lower `OPENAPI_MAX_CHARS` (measured + ~500) or a recorded "no gain".

- [ ] **Step 1:** Write a failing test in `factor-one-of.test.ts`: an inline object in a `SpellEffect*` variant structurally equal to an existing `Effect.*` component is emitted as `$ref` to it; a non-equal one stays inline.
- [ ] **Step 2:** Run `pnpm test:run lib/server/content/__tests__/factor-one-of.test.ts` -> FAIL.
- [ ] **Step 3:** Implement dedupe by canonical JSON key (sorted keys) against already-emitted `Effect.*` components, extending the existing factoring pass; public paths/contract unchanged (components only gain `$ref`s).
- [ ] **Step 4:** Run the three `openapi*.test.ts` files and `factor-one-of.test.ts` -> PASS. Print the measured document size; if smaller, set `OPENAPI_MAX_CHARS` = measured + ~500, else revert and note "no gain" in the plan result.
- [ ] **Step 5:** Commit `perf(openapi): dedupe SpellEffect inline copies`.

### Task 2: Headroom options doc and p12 trial merge

**Files:** Create `docs/superpowers/specs/2026-12-10-effect-registry-budgets-headroom-options.md`. No code.

- [ ] **Step 1:** Measure current headroom: `Effect.flag` margin in `schemaToolChars` (`AI_LIMITS.schemaToolChars` 18_600 vs measured) and OpenAPI margin. Write 2-3 options so a new effect field stops consuming them (e.g. per-kind schema on request via `content_schema(effectKind)` for flag subsets; flag subsets served at separate URLs; raising limits), each with cost, contract impact, and a recommendation. State that raising limits and changing the public contract need the owner's explicit "yes".
- [ ] **Step 2:** Trial merge in a temp worktree (never the primary folder): `git worktree add ../dnd-tracker-trial-merge feat/effect-registry-budgets` (detached copy), `git merge --no-commit feat/ability-coverage-p12` and `git merge --no-commit main`; list conflicts in `lib/server/content/tool-schemas.ts`, `lib/constants/ai-errors.ts` (or the file holding AI errors), limit constants; run `pnpm cycles` and `tsc --noEmit` plus the `tool-schemas`/`openapi` tests there. Record the result and the resolution rule (ratchets only shrink) in the options doc; abort the merge and remove the temp worktree.
- [ ] **Step 3:** Commit `docs: effect budget headroom options and p12 trial merge`.

### Task 3: Edit-route scope restructure (S1; owner chose it over kind shards after Task 0)

Decision (owner, 2026-12-10): kind shards are dropped (5.8 KB for high complexity). Instead edit routes stop inheriting unread namespaces. Task 0 numbers (uk, pilot `spells/[spellId]/edit`): S1 = 14.5 KB, units edit 21.4 KB; the spike doc has per-namespace tables and reader audit.

**Files:** `lib/i18n/route-scopes.ts` (PACKS/ROUTE_SCOPES for the four edit/new routes and their layout chain), `lib/i18n/test/route-budgets.ts`, tests in `lib/i18n/__tests__/{route-scopes,scope-size}.test.ts`, route smoke test file `lib/i18n/__tests__/edit-routes-keys.test.ts` (new).

**Interfaces:** Consumes the Task 0 tables (namespaces with no readers: `characterProfile`, `rest`, `races`, `feats`, `backgrounds`, `skills`, `artifacts`, `contentImport`, `contentCopy`, plus `editors` on the unit routes). Produces lower budgets for `[id]/dm/spells/[spellId]/edit`, `[id]/dm/spells/new`, `[id]/dm/units/[unitId]/edit`, `[id]/dm/units/new`.

- [ ] **Step 1:** Re-verify each candidate namespace with a fresh reader audit (static grep of `useTranslator('<ns>')`, `useTranslations`, `getTranslator`, key emitters in `lib/utils/**` and zod/validation issue keys that translate under that ns, plus runtime-built keys `` `ns.${...}` ``). Drop from the candidate list anything with any reader reachable from the four routes; list the final set in the commit message.
- [ ] **Step 2:** Failing test `edit-routes-keys.test.ts`: for each of the four routes, load messages via the route's namespace set (same as `scope-size.test.ts`) and assert that every translator namespace imported by the route subtree components (collected by a scan of the subtree) is present; assert the removed namespaces are absent. Run: FAIL.
- [ ] **Step 3:** Restructure the four routes' scopes (new narrower pack for the edit routes; other routes untouched, battle/character sheet/units list keep their packs). Run `pnpm test:run lib/i18n/__tests__/route-scopes.test.ts lib/i18n/__tests__/route-scopes-model.test.ts lib/i18n/__tests__/edit-routes-keys.test.ts`: PASS.
- [ ] **Step 4:** Lower `route-budgets.ts` for the four routes (and any route sharing the changed layout chain) to measured + ~0.3 KB; run `scope-size.test.ts`; confirm savings >= 12 KB uk on the pilot, else report numbers (then add lever b/c only for routes that miss, measured the same way).
- [ ] **Step 5:** Gates `pnpm cycles`, `pnpm exec tsc --noEmit`, `pnpm test:ratchets`; eslint on touched files; commit `perf(i18n): narrow edit-route scopes`.

### Task 3b: Flag-subset schemas via `content_schema` (headroom option A, owner chose it)

Spec: `docs/superpowers/specs/2026-12-10-effect-registry-budgets-headroom-options.md` option A. AI contract only; public OpenAPI and limits untouched except lowering.

**Files:** `lib/server/content/tool-schemas.ts` (stub `Effect.flag` subsets the way `EFFECT_STOPS` stubs other unions; `content_schema(kind, effectKind:'flag', flag?)`), the `content_schema` tool definition/validation (400 with the list of known flags like `effectKind`), `lib/constants/ai.ts` (`schemaToolChars` lowered to measured + ~500), tests in `lib/server/content/__tests__/tool-schemas.test.ts`.

**Interfaces:** Consumes existing `STOPS`/`EFFECT_STOPS`, `build`, `content_schema`. Produces `content_schema` returning one flag subset for a known `flag`, a stub (pointing at this call) for the unscoped flag union.

- [ ] **Step 1:** Failing tests: (a) unscoped abilities/spells schema contains a stub for flag subsets, not the subsets; (b) every flag id in the registry resolves through `content_schema(..., flag)`; (c) unknown flag -> 400 listing known flags; (d) no single subset exceeds `schemaToolChars`; (e) a synthetic extra flag field in a fixture leaves the unscoped schema size unchanged.
- [ ] **Step 2:** Implement; run `pnpm test:run lib/server/content/__tests__/tool-schemas.test.ts` plus the AI tool tests that import it (`pnpm test:related lib/server/content/tool-schemas.ts`).
- [ ] **Step 3:** Lower `schemaToolChars`; update `docs/architecture/ai.md`; eslint touched files; `pnpm cycles`; commit `feat(ai): flag-subset schemas via content_schema`.

### Task 4: Live run (Sonnet browser agent, only if Task 3 was built)

- [ ] **Step 1:** `pnpm build && pnpm start` in the worktree against the local DB (next start, not dev); use test accounts from the `reference-test-accounts` memory (DM account; never the main email for mail).
- [ ] **Step 2:** Agent opens: a spell with only core kinds, a spell with a rare kind (incl. nested), the add-effect menu, in uk and en. Checks: no raw keys, no flicker of visible effect text, requests to `/api/i18n/kind-texts/<locale>` only when expected (menu open / rare kind), battle and character sheet routes unaffected.
- [ ] **Step 3:** Report to the owner with evidence; if the app cannot be started, say so explicitly, do not claim done. Stop the agent via TaskStop after its report.

### Task 5: Finish

- [ ] **Step 1:** Final Opus review of the branch diff vs main (one agent); fix findings via Sonnet.
- [ ] **Step 2:** `/simplify` with 1 agent on the branch diff.
- [ ] **Step 3:** Update `docs/architecture/{i18n,abilities,ai,content-api}.md` and `docs/STATUS.md` honestly (what was reached, what not, measured numbers, the "a new effect field adds no budget" rule only where true). Update memory `project-effect-registry-budgets.md`.
- [ ] **Step 4:** One full `pnpm test:run`; `pnpm cycles`, tsc, `pnpm test:ratchets`.
- [ ] **Step 5:** Only on the owner's "yes": `git mv` the spec(s)/plan(s) to `docs/archive/superpowers/` inside the merge commit; merge into local `main` through a temp worktree; sync any worktree sitting on main after moving the ref; no push.
