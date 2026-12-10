# Effect registry budgets: new effect fields stop growing i18n, AI-schema and OpenAPI budgets

Status: draft for review. Branch `feat/effect-registry-budgets` (worktree `../dnd-tracker-effect-budgets`, from main fbe896c86).

## Goal

A new ability-effect field or kind (coverage epic tail after 11d-2) must not raise any of:

1. uk/en gzip scope budgets of editor/view pages (`lib/i18n/test/route-budgets.ts`: `dm/spells/[spellId]` 74.2, `…/edit` 82.7, `dm/units/[unitId]/edit` 89.6, `dm/units/new` 88.9 KB);
2. the AI schema size (`AI_LIMITS.toolResultChars` 31 500, spell schema measured 31 458 chars);
3. the OpenAPI ceiling (238 400 chars in `openapi.test.ts`, `openapi-4f2.test.ts`, `openapi-4f4.test.ts`; measured 238 361).

Existing values must drop noticeably. Ratchets only shrink.

## Measurements (2026-12-10)

**AI schema.** Effect unions are already stubs (`Effect`, `SpellEffect`, `NonRandomEffect` → pointer to `content_schema(kind:"abilities", effectKind)`), so new effect fields do not grow it. The spell schema (31 458) is: `SpellTargeting` 9 106, `Condition` 5 093, `ZoneTrigger` 2 091, `SpellResolution` 1 593, `SpellCastingTime` 1 577, `SpellFx` 1 184, `SpellTargetFilter` 957. Abilities schema 13 410: `Condition` 5 093, `Trigger` 4 231, `AbilityLimits` 1 019.

**OpenAPI.** components 187 644, paths 48 859, 161 schemas. Effect schemas (`Effect*`, `SpellEffect*`, `NonRandomEffect`): 73 schemas, 78 306 chars. `Effect.flag` alone 23 310 (a `oneOf` of subsets, each repeating `target`/`duration`/`linkedToCondition`; 139 `$ref`s). Others: `SpellEffect` 17 637, `SpellTargeting` 10 393, `RulesetPatch` 9 308, `Condition` 5 132.

**i18n (uk, gzip).** Edit-route packs: `characterSheet` 26.0, `abilityDisplay` 19.2, `abilityEditor` 12.5 KB. In namespaces: `abilityRegistry` 14.6 (`summary` 8.8, `options` 2.6, `effects` 1.8, `triggers` 1.7), `abilityEditor` 5.9 (`fields` 2.8, `flags` 2.1), `editors.spellEffects` 5.2, `spellEditor` 3.9. Per-kind texts total ≈20 KB; the rest of the pack weight (`characterSheet` etc.) is out of scope.

## Reuse (searched before design)

- `lib/server/content/tool-schemas.ts`: stub mechanism `STOPS`/`EFFECT_STOPS`, `build(root, stops)` BFS over `$defs`, `content_schema(kind, effectKind)`. Extend it, do not write a second serializer.
- `lib/server/content/json-schema.ts` (`toJsonSchemas`, `effectKind`, `pascal`) for OpenAPI components.
- `lib/i18n/route-scopes.ts` `PACKS`/`ROUTE_SCOPES`, `scope-size.test.ts`, `route-budgets.ts`, `routeNamespaces`; `lib/i18n/messages.ts` `loadMessages`; `PrefetchedQuery` for first-HTML data.
- `AI_LIMITS` in `lib/constants/ai.ts`.
New code is needed because none of these shard texts per kind or stub non-effect defs.

## Design

### A. AI schema (decisions: separate limit, stub more defs)

1. Stub `Condition`, `Trigger` and the large `SpellTargeting` sub-defs (`ZoneTrigger`, `SpellTargetFilter`, `SpellResolution`) the same way as `Ability`/`Effect`. Stub text points to `content_schema(kind:"abilities"|"spells", def:"<Name>")`.
2. `content_schema` gains optional `def` (validated against known def ids, 400 with the list otherwise, like `effectKind`); it returns that def built with `build(def, {})` and own nested stubs only for the effect union.
3. Add `AI_LIMITS.schemaToolChars` (initial 16 000, then measured + ~0.5K headroom) used only by `tool-schemas.test.ts`. `toolResultChars` stays untouched: it clips every tool result (`define.ts`, `projection.ts`, `import-content.ts`, `page-diff.ts`).
4. A new test: every stubbed def resolves through `def`, and no def's own schema exceeds `schemaToolChars`.
5. `ai.md`: provider key and `ai_proposals` rules unaffected (schema is static text).

Expected: spell schema ≈31 K → ≈15 K; later growth of `Condition`/`SpellTargeting` fields moves into `def` payloads, which are measured per def.

### B. OpenAPI (decision: shared `$ref`s only, public contract unchanged)

1. `Effect.flag`: hoist the properties common to all subsets (`kind`, `target`, `duration`, `linkedToCondition`) into one shared component and build each subset as `allOf: [{$ref: FlagBase}, {properties: …}]` (or drop repeats when subsets are identical). Same treatment for any other `oneOf` kind whose variants repeat a prefix (found by a scratch measurement over `Effect.*`).
2. Dedupe identical inline sub-objects found in `SpellEffect*` that exist as `Effect.*` (reuse `$ref` instead of a copy).
3. All three ceiling tests lose their changelog comment and share one constant `OPENAPI_MAX_CHARS` (one place to lower) set to measured + ~0.5K.
4. Out of scope: moving effect schemas out of the document (would change the contract for external clients). Revisit only if the ceiling still grows.

Expected: ≈ −10 K (`Effect.flag` shrinks ≈50%); effect-field growth is paid once per field instead of per subset.

### C. i18n (decision: spike first, pilot on spell page)

Idea: shard per-kind texts out of `abilityRegistry.{summary,effects,options}`, `abilityEditor.{fields,flags}` and `editors.spellEffects` by kind group. Core shard (common kinds) stays in the route scope; rare and system kinds (WFRP, zone, map, talent groups) move into on-demand shards.

Constraints:
- Text visible in the first HTML (existing ability descriptions) must not flicker. The server computes the set of kinds present in the page data and sends exactly those shards with the route scope (via `PrefetchedQuery`/`RouteScope`); no client fetch for visible text.
- Only the "add effect" menu and unseen kinds load lazily on open, through a hook in `lib/hooks/abilities` (no `fetch`/`@/lib/api` in components).
- Non-React code still returns keys; shard id is derived from a registry row `group`, so a new kind with its texts costs nothing in unrelated routes. Cyrillic stays in `messages/` only; `label-keys` tests must cover each shard in both locales.
- Core never names a system or module: shards for system kinds are declared by the system's own `meta.i18n`.

**Step C0 (spike, gate).** On `dm/spells/[spellId]` only: split `abilityRegistry`/`editors.spellEffects` into core + shards, load shards for kinds in the spell data server-side, lazy-load the menu shard. Report: KB saved, any flicker (browser check on next start, not dev), and whether next-intl message merge (`extend-messages`/`extend-locale-scope`) can host shards without a new provider. If it saves < 5 KB or flickers, stop and report; C1 is not started without a new "yes".

**Step C1 (after spike).** Roll the mechanism to the remaining editor/view routes (`spells/[spellId]/edit`, `spells/new`, `units/[unitId]`, `…/edit`, `units/new`, other `abilityDisplay` consumers), add a ratchet that fails when a core shard grows beyond its budget, and document it in `docs/architecture/i18n.md` + `abilities.md`.

### D. Ratchets and docs

- After each part, lower the budgets to measured values (`route-budgets.ts`, `schemaToolChars`, `OPENAPI_MAX_CHARS`); no budget may rise (`ratchet --write` refuses growth without `--allow-growth`).
- Update `docs/architecture/{i18n,ai,abilities,content-api}.md` and `docs/STATUS.md`; add a short rule: "a new effect field adds no budget".

## Order and execution

A (AI) → B (OpenAPI) → C0 spike (gate) → C1 → D. A and B are independent and small; C is the risk.
Execution: Sonnet subagent-driven, point tests only in the foreground, one full `pnpm test:run` at the end, one final Opus review, `/simplify` with one agent, gates (`pnpm cycles`, ratchets, tsc, lint per folder). No push; merge to local `main` only after the owner's "yes".

## Non-goals

- Changing `characterSheet`/`battle` packs or other namespaces.
- Changing the public OpenAPI contract or removing effect schemas from it.
- Lowering `toolResultChars`.

## Success criteria

- A: spell schema ≤ ~16 000 chars, `schemaToolChars` introduced, `toolResultChars` unchanged.
- B: OpenAPI ≤ ~228 000 chars and a single ceiling constant.
- C: spike result recorded; if go, each listed editor route drops by the measured amount and a new kind in a rare group changes no core-route budget.
- Adding a synthetic effect field in a test fixture does not change any of the three measurements.

## Addendum 2026-12-10 (round 2): close open items, finish C0

Status: draft for review. Supersedes the C0 gate of the spike report (5.7 KB < 8 KB stop); the owner asked to retry with combined levers and a harder target.

### Goal
- i18n: edit routes (`spells/[spellId]/edit`, `spells/new`, `units/[unitId]/edit`, `units/new`) drop >= 12 KB uk gzip. If the measured sum is lower, stop and report; no mechanism is built without a gain.
- OpenAPI: try B.2 (dedupe inline `SpellEffect*` copies vs `Effect.*`), lower `OPENAPI_MAX_CHARS` to measured + ~0.5K.
- Headroom: options document only (no code, no limit raise without an explicit owner yes; public OpenAPI contract unchanged without a yes).
- p12: trial merge of `feat/ability-coverage-p12` and `main` in a temp worktree; conflicts in `tool-schemas.ts`/ceiling constants resolved by "ratchets only shrink".

### Measured upper estimate (from the spike report)
(a) kind shards ~5.7 KB; (b) route split of edit-only namespaces ~0 for edit routes (already only on edit/new); (c) trim/lazy `abilityRegistry.summary` non-kind part ~1.5-2 KB. Sum ~7-8 KB, below the target; a further lever must be found in Task 0 (candidates: parts of `characterSheet` 26 KB and `abilityDisplay` 19 KB not read by the spell/unit editors).

### Design
**Task 0 (measurement, no code kept).** Scratch script computes real route gzip (same method as `scope-size.test.ts`) for each lever and their combination, per edit route, uk and en; plus a reader audit of `characterSheet`/`abilityDisplay` keys used under the spells/units edit subtrees. Output: table lever -> KB per route.

**Gate (owner).** Sum >= 12 KB uk: build the Task 6 mechanism from the plan (`KIND_TEXT_PATHS` manifest, `splitKindTexts`, `loadMessages(..., { lazyRareKinds })`, static `app/api/i18n/kind-texts/[locale]` route, `lib/api/i18n.ts` + `lib/hooks/i18n/`, `KindTextsScope`, `CORE_KINDS`), plus whichever extra lever Task 0 selects. Otherwise stop and report the numbers.

**First-HTML rule (unchanged).** The server sends shards for kinds present in page data (recursive collector over `when`/`randomOf`/`chooseOne`/zone triggers); only the add-effect menu and unseen kinds load lazily; fallback is `abilityRegistry.unknownEffect`, never a raw key.

### Constraints
Core names no system/module; Cyrillic only in `messages/`; files <= 500 lines; ratchets only shrink; no `fetch`/`@/lib/api` in components.

### Execution
Sonnet subagent-driven, one dispatch per related group, never parallel; gates `pnpm cycles`, tsc, `pnpm test:ratchets`, one full `pnpm test:run` (known failing: `components/choices/editor/og.test.tsx`, also on main); one final Opus review; `/simplify` with 1 agent. Live run: Sonnet browser agent on `next start` (core-kind spell, rare-kind spell, add-effect menu; no raw keys; requests to `/api/i18n/kind-texts`); if no stage, say so, not "done". Finish: update `docs/architecture/{i18n,abilities,ai,content-api}.md` and `STATUS.md` honestly, `git mv` spec/plan to `docs/archive/superpowers/` in the merge commit, merge to local `main` via temp worktree, sync worktree on main. No push.

### Success criteria
- Task 0 table recorded; gate decision recorded.
- If go: each edit route drops by the measured amount, budgets lowered, a new kind in a rare group changes no core-route budget.
- OpenAPI B.2 result measured and ceiling lowered or "no gain" recorded.
- Headroom options and p12 trial-merge result written down.
