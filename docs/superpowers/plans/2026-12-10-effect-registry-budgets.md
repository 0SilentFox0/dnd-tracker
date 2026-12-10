# Effect registry budgets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax. Lean plan: signatures, test cases and decisions; the implementer writes the code.

**Goal:** a new ability-effect field/kind no longer raises the AI-schema, OpenAPI or editor-page i18n budgets, and the current values drop.

**Architecture:** (A) stub the heavy non-effect defs in the AI schema and serve them through a new `def` parameter of `content_schema`, with its own `schemaToolChars` limit; (B) factor the repeated property prefix of `oneOf` unions (`Effect.flag`) into a shared component in the OpenAPI/JSON-schema builder; (C0) spike: split per-kind texts of `abilityRegistry`/`abilityEditor`/`editors` into a core part (in the route scope) and a rare part (loaded on demand) on one page, then a hard gate; (D) lower ratchets and update docs.

**Tech Stack:** Next.js 16, TypeScript strict, Zod 4 (`z.toJSONSchema`), next-intl 4, TanStack Query, Vitest (`pnpm test:run <file>`).

**Spec:** `docs/superpowers/specs/2026-12-10-effect-registry-budgets-design.md`

**Worktree:** `/Users/silentfox/Work/dnd-tracker-effect-budgets` (branch `feat/effect-registry-budgets`; `node_modules` is a symlink to the primary checkout, git-ignored). Work only there. No push.

## Global Constraints

- Repo CLAUDE.md: `@/` imports only, files ≤ 500 lines, no Cyrillic outside `messages/` (new comments English, minimal), core never names a system or module, i18n ratchets, ratchets only shrink.
- `toolResultChars` (31_500) is NOT changed: it clips every tool result (`lib/ai/tools/define.ts`, `projection.ts`, `import-content.ts`, `page-diff.ts`).
- Public OpenAPI contract unchanged: same schemas, same validity; only structure inside a component may be refactored to equivalent `allOf`/`$ref`.
- Text for models (`description`, stubs) is English, no namespace.
- Tests: point tests in the foreground (`pnpm test:run <file>`), never two heavy jobs in parallel; lint per file (`pnpm exec eslint --fix <files>`), no repo-wide lint. One full `pnpm test:run` only at the very end (controller does it).
- Baselines measured 2026-12-10: AI spells create 31 458 chars, abilities 13 410; OpenAPI 238 361 (effect schemas 78 306, `Effect.flag` 23 310); `dm/spells/[spellId]/edit` uk 82.7 KB gzip budget.
- Commits: end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- `content_schema` with an unknown `def` → 400 listing valid defs (same shape as unknown `effectKind`), never a 500 or an empty schema.
- A stubbed def must be reachable: every `$ref` id left in a built schema either is in `$defs` or is a stub whose `def` value works (existing `refsResolve` helper in the test).
- Factored `oneOf` members must mean exactly what they meant: the round-trip test (Task 3 f) covers a flag subset with only `{kind, flag}` and one with `linkedToCondition`.
- Subsets whose common prefix is empty, and `oneOf`s that contain non-object members (`$ref`), must be left untouched, not crash.
- Rare-kind texts missing at render time (spike): the UI shows the existing `unknownEffect` fallback or the loaded text, never a raw key, never a thrown error.
- Locale `en` falls back to `uk` per existing `loadMessages` merge; the rare shard route must do the same.

---

## Part A — AI schema

### Task 1: stub heavy defs + `def` selector (`tool-schemas.ts`)

**Files:**
- Modify: `lib/server/content/tool-schemas.ts` (currently 161 lines)
- Modify: `lib/constants/ai.ts` (add `schemaToolChars: 16_000` to `AI_LIMITS`, next to `toolResultChars`; do not touch it)
- Modify: `lib/server/content/__tests__/tool-schemas.test.ts`

**Interfaces:**
- Produces: `export const STUB_DEFS: readonly string[]` (ordered by size; start: `SpellTargeting`, `Condition`, `Trigger`, `ZoneTrigger`, `SpellTargetFilter`) and `contentSchema(input: { kind; op?; effectKind?; def?: string }): Schema`. `def` is mutually exclusive with `effectKind`; `kind` is still required (used only to resolve the component namespace, ignored for `def`).
- Behavior: in `STOPS` every def of `STUB_DEFS` becomes `{ description: 'Schema: content_schema(kind: "<kind>", def: "<Name>")' }` (use `kind: "abilities"` for `Condition`/`Trigger`, `"spells"` for the spell ones). `def: X` returns `build(X, STOPS minus X)` (nested effect unions and the other stubs stay stubs). Unknown `def` → `ContentError(..., 400, undefined, { def, defs })` with a new key (do not reuse `ASSISTANT_EFFECT_KIND_UNKNOWN`): add `API_ERRORS.ASSISTANT_SCHEMA_DEF_UNKNOWN: 'errors.assistantSchemaDefUnknown'` (params `{ def, defs }`), texts in `messages/{uk,en}/errors.json` (the `api-errors-coverage` test checks both locales and ICU params). Memo key must include `def`.
- Also stub in the `abilities` build: `build('Ability', { ...EFFECT_STOPS, ...stubs })` so Condition/Trigger shrink the abilities schema too (the effect-kind build `Effect.<kind>` keeps `{}` stops except it may stub `Condition`; keep behavior: only stub in the Ability/Spell/Unit roots).

- [ ] **Step 1: Failing tests** in `tool-schemas.test.ts`:
  - `it.each(Object.keys(CONTENT_RESOURCES))` existing "fits" check now uses `AI_LIMITS.schemaToolChars` (change the `fits` helper) → spells create/update fail at 31 K.
  - `spells create` schema: `$defs.SpellTargeting.description` contains `def: "SpellTargeting"` and has no `properties` key.
  - `contentSchema({ kind: 'spells', def: 'SpellTargeting' })` has real `properties`, fits `schemaToolChars`, `refsResolve` passes, and its nested `Condition` is a stub.
  - each of `STUB_DEFS` via `def` fits and resolves.
  - unknown `def: 'Nope'` throws `ContentError` 400 with `API_ERRORS.ASSISTANT_SCHEMA_DEF_UNKNOWN` and params listing `STUB_DEFS`.
  - `abilities` schema (no effectKind) < 8 000 chars.
- [ ] **Step 2:** `pnpm test:run lib/server/content/__tests__/tool-schemas.test.ts` → expect the new cases to FAIL.
- [ ] **Step 3: Implement.** If spells create is still > ~16 000 after the five stubs, add the next-largest def from a scratch measurement (`SpellResolution`, `SpellCastingTime`) — keep the list data-driven, not a one-off.
- [ ] **Step 4:** run the test file again → PASS; also `pnpm test:run lib/server/content/__tests__/api-errors-coverage*` (`lib/constants/__tests__/api-errors-coverage.test.ts`) → PASS.
- [ ] **Step 5:** set `schemaToolChars` to the max measured (spells/units/abilities kinds and every `def`) + ~500, rounded up to 100. `pnpm exec eslint --fix` on touched files. Commit `feat(ai): stub heavy defs in content_schema, add def selector and schemaToolChars`.

### Task 2: expose `def` in the AI tool, assistant action and descriptions

**Files:**
- Modify: `lib/ai/tools/content.ts` (input of `contentSchemaTool`: add `def: z.string().max(100).optional()`; description mentions stubs: "Fields shown as stubs (Condition, Trigger, SpellTargeting, …) come from `def`.")
- Modify: `lib/server/assistant/actions/content-reads.ts` (input of the `content.schema` action: add `def`)
- Check: `lib/server/assistant/actions/content-aliases.ts` (the `content_schema` case — must pass `def` through), `lib/ai/tools/__tests__/content.test.ts`, `app/api/__tests__/api-tokens-mcp.test.ts:553` (MCP tool list/schema snapshot, update only if it asserts the input shape).
- Modify: stub descriptions in `tool-schemas.ts` so they name the exact call.

- [ ] **Step 1:** failing test in `lib/ai/tools/__tests__/content.test.ts`: `content_schema` with `{ kind: 'spells', def: 'Condition' }` maps to `content.schema` with `def` preserved (mirror the existing `['content_schema', { kind: 'units' }, 'content.schema']` row), and a `content-actions.test.ts` case that the action returns the `Condition` schema.
- [ ] **Step 2:** run both → FAIL. **Step 3:** implement. **Step 4:** run both + `api-tokens-mcp.test.ts` → PASS.
- [ ] **Step 5:** eslint on touched files; commit `feat(ai): pass def through content_schema tool and assistant action`.

---

## Part B — OpenAPI

### Task 3: factor common `oneOf` property prefix

**Files:**
- Modify: `lib/server/content/json-schema.ts` (add the helper; if the file would pass ~450 lines put it in a new `lib/server/content/factor-one-of.ts` and import it)
- Modify: `lib/server/content/__tests__/` — new `factor-one-of.test.ts`

**Interfaces:**
- Produces: `export function factorOneOf(schemas: Record<string, Record<string, unknown>>, opts?: { prefix: string }): Record<string, Record<string, unknown>>` — pure. For every component whose root is `{ oneOf: Member[] }` with ≥ 3 members all being `{ type: 'object', properties }` (no `$ref`/`allOf` members, no `additionalProperties: false` anywhere in the members, otherwise skip that component), compute the properties deep-equal in **all** members; if ≥ 1 and the saving is positive, add component `${id}.Base` = `{ type: 'object', properties: common }` and rewrite each member to `{ allOf: [{ $ref: <prefix>${id}.Base }, { type: 'object', properties: rest, required: member.required }] }` (drop an empty `properties`). `prefix` defaults to `#/components/schemas/` (AI schema builder uses `#/$defs/`).
- Applied at the end of `toJsonSchemas` (so both OpenAPI and `tool-schemas.ts` benefit). The AI `build()` collects `$ref`s, so `Effect.flag.Base` is picked up automatically; the stub map must not need changes.
- Note on expectation: the common prefix of flag subsets is `kind` + `target` + `duration` (≈130 chars/member before wrapper overhead), so expect ≈ −5…10 KB, not more. If the measured saving is < 3 KB, stop and report instead of adding complexity.

- [ ] **Step 1: Failing unit tests** (`factor-one-of.test.ts`): (a) 3 object members sharing `kind`+`target` → Base created with exactly those, members become `allOf`; (b) a member without the property → it is not in common; (c) members containing a `$ref` member → component untouched; (d) `additionalProperties:false` present → untouched; (e) fewer than 3 members → untouched; (f) equivalence by round-trip: no JSON-schema validator is a dependency (no ajv), so a test helper `expandFactored(schema, components)` inlines every `allOf: [{$ref Base}, rest]` back into one object (merge `properties`, keep `required`) and the test asserts it deep-equals the pre-factoring member for every `Effect.flag` member of the real built schemas (property order ignored). Also assert `Effect.flag.Base` exists and every `$ref` in the output resolves.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement and wire into `toJsonSchemas`.
- [ ] **Step 4:** run `factor-one-of.test.ts`, `openapi.test.ts`, `openapi-4f2.test.ts`, `openapi-4f4.test.ts`, `tool-schemas.test.ts` one by one (foreground) → PASS (ceilings only get roomier). Record the new OpenAPI total and `Effect.flag` size in the commit message.
- [ ] **Step 5:** eslint touched files; commit `feat(openapi): factor shared oneOf properties into a base component`.

### Task 4: single OpenAPI ceiling constant

**Files:**
- Create: `lib/server/content/__tests__/openapi-limit.ts` (not a `*.test.ts`; verify vitest `include` does not pick it up) exporting `export const OPENAPI_MAX_CHARS = <measured after Task 3 + 500, rounded up to 100>`
- Modify: `openapi.test.ts:102`, `openapi-4f2.test.ts:27`, `openapi-4f4.test.ts:36` — replace the `238_400` literal and its ~2 KB changelog comment with the import (`toBeLessThan(OPENAPI_MAX_CHARS)`); keep a one-line comment `// ratchet: lower when the measured size drops` in the helper only.

- [ ] **Step 1:** edit the three tests + helper. **Step 2:** run the three files → PASS. **Step 3:** eslint; commit `test(openapi): one ceiling constant`.

---

## Part C0 — i18n spike (gate)

Pilot: the spells subtree. Scope layouts nest (`dm/spells/layout.tsx` loads `[id]/dm/spells`, then `[spellId]`, `new`, `[spellId]/edit` add their own), and `abilityDisplay`/`contentLibrary` come from the parent `[id]/dm/spells` layout, so the pilot strips rare texts at that level and every page under it (list, view, edit, new) must be covered. Budgets touched: `[id]/dm/spells`, `[id]/dm/spells/[spellId]`, `…/edit`, `…/new`. Goal of the spike is an answer, not a finished mechanism: saved KB, flicker, integration cost.

### Task 5: measure the shardable potential (no product code)

**Files:** scratch only (`lib/__scratch__/`, deleted before commit) + results written to `docs/superpowers/specs/2026-12-10-effect-registry-budgets-spike.md`.

- [ ] **Step 1:** For namespaces `abilityRegistry`, `abilityEditor`, `editors` (uk), list the subtrees keyed by an effect kind or flag (e.g. `abilityRegistry.effects.<kind>`, `abilityRegistry.summary.effects.<kind>`, `summary.flags.<flag>`, `abilityEditor.fields/flags/templates.<kind>`, `editors.spellEffects.kinds/fields.<kind>`) and their gzip bytes (use the same `gzipSync(JSON.stringify(trimWhatsNew(...)), {level: 9})` as `scope-size.test.ts`).
- [ ] **Step 1b:** Dependency map: for each of those subtrees, which components read it (`grep` for the namespace usage, `useAbilityText`, `renderSegment`, `useTranslations('abilityRegistry')`) and which routes render them (spells subtree, battle, character sheet, units…). The pilot is only valid if every consumer under the stripped layouts can be wrapped in `KindTextsScope`; list any that cannot.
- [ ] **Step 2:** Compute kind usage frequency across published content (`data/templates/**` abilities, effects of spells/units) and define `CORE_KINDS` = smallest set covering ≥ 95 % of effect occurrences. Compute gzip of the rest (`rare`).
- [ ] **Step 3:** Write the table to the spike file: total per-kind bytes, core, rare, projected uk/en saving on `dm/spells/[spellId]` and on `…/[spellId]/edit`. **Gate 1:** projected saving on the pilot route < 8 KB gzip → stop here, commit the report, tell the controller (no Tasks 6–8).
- [ ] **Step 4:** commit `docs: i18n kind-shard measurements`.

### Task 6: split mechanism + on-demand loading (only if Gate 1 passes)

Design decisions (implementer follows, may adjust file names but not the contract):
- Rare texts keep their key paths, so call sites, `global.d.ts` types and the per-namespace `label-keys-*` tests do not change; only *where they are loaded from* changes. Do NOT split the JSON files and do NOT reuse `MERGES`: `MERGES` is built from system `meta.i18n.merge` (core must not add rows there), and splitting `abilityRegistry.json` would change `typeof abilityRegistry` in `global.d.ts` and the label-keys tests. Instead a manifest `KIND_TEXT_PATHS: ReadonlyArray<{ ns: Namespace; path: string }>` (paths found in Task 5, e.g. `abilityRegistry` → `effects`, `summary.effects`, `summary.flags`) and a pure `splitKindTexts(messages: Tree, coreKinds: ReadonlySet<string>): { core: Tree; rare: Tree }` in `lib/i18n/kind-texts.ts` that moves, under each manifest path, the children whose key is not in `coreKinds` into `rare` (same nesting).
- `loadMessages(locale, namespaces, opts?: { lazyRareKinds?: boolean })`: with the flag, returns `core` only. `RouteScope`/`ExtendLocaleScope` get a prop `lazyRareKinds` (default false) set only on the spells-subtree layouts; every other route is untouched.
- A public static route `app/api/i18n/kind-texts/[locale]/route.ts` (`generateStaticParams` for `uk`/`en`, `Cache-Control: public, max-age=31536000, immutable`) returns the `rare` tree of `loadMessages(locale, KIND_TEXT_NAMESPACES)` (en falls back to uk through the existing merge). Egress: one cacheable request per locale.
- Client: `lib/api/i18n.ts` `getKindTexts(locale)`; `lib/hooks/i18n/` (new domain folder with `index.ts` barrel and `keys.ts` factory `kindTextKeys.all(locale)`): `useKindTexts({ enabled })` (`staleTime: Infinity`) and a provider component `KindTextsScope` (in `components/common/`) that wraps children in the existing `ExtendMessages` once data is present. `useNeedsRareKinds(kinds: readonly string[]): boolean` is a pure helper (`lib/utils/abilities/`) returning true when any kind is outside `CORE_KINDS`.
- Triggers for loading: (a) the "add effect" menu opens or gets focus/hover; (b) the rendered ability/spell data contains a rare kind. Until loaded, existing fallback (`abilityRegistry.unknownEffect`) shows; never a raw key.
- `CORE_KINDS` lives in `lib/constants/abilities/` (generated by Task 5's script, committed); a unit test asserts that for every `EFFECT_KINDS` entry its texts exist either in the core tree or the rare tree of both locales (a new kind cannot silently lose its text).

**Files:** `lib/i18n/kind-texts.ts`, `lib/i18n/messages.ts` (opts), `lib/i18n/extend-locale-scope.tsx`, `lib/i18n/route-scope.tsx`, the four spells-subtree `layout.tsx` files, `app/api/i18n/kind-texts/[locale]/route.ts`, `lib/api/i18n.ts`, `lib/hooks/i18n/{index,keys,useKindTexts}.ts`, `components/common/KindTextsScope.tsx`, `lib/utils/abilities/needs-rare-kinds.ts`, `lib/constants/abilities/core-kinds.ts`, tests beside each.

- [ ] **Step 1: Failing tests:** `kind-texts.test.ts` (`splitKindTexts`: core ∪ rare deep-equals the input, they are disjoint, paths outside the manifest untouched, missing path ignored); `needs-rare-kinds.test.ts` (core-only → false, one rare → true, empty → false); `kind-texts` route test (uk returns a tree containing a known rare key; en with a key missing in en falls back to uk; unknown locale → 404); the `CORE_KINDS` coverage test above; `loadMessages(..., { lazyRareKinds: true })` omits a rare key and keeps a core key.
- [ ] **Step 2:** run each → FAIL. **Step 3:** implement (split script first, run it once, commit its output). **Step 4:** run those tests + `lib/i18n/__tests__/route-scopes*.test.ts`, `label-keys*.test.ts`, `server-namespaces*.test.ts`, `scope-size.test.ts` individually → PASS (budgets only get roomier).
- [ ] **Step 5:** eslint touched files + `pnpm cycles`; commit `feat(i18n): split rare effect-kind texts into on-demand namespaces`.

### Task 7: wire the pilot page and measure

**Files:** `app/(app)/campaigns/[id]/dm/spells/[spellId]/page-client.tsx` (or the component that renders the effect list/menu), the "add effect" menu component (find with `grep -rn "spellEffects" components`), `lib/i18n/test/route-budgets.ts` (lower `[id]/dm/spells`, `[id]/dm/spells/[spellId]`, `…/edit`, `…/new` to measured + ~0.3 each), and the four spells-subtree layouts (`lazyRareKinds` on their `RouteScope`).

- [ ] **Step 1:** wrap the body of every page under the stripped layouts (list, view, edit, new) in `KindTextsScope` with `enabled = useNeedsRareKinds(kindsOf(spell))`; menu open triggers `enabled`. Component tests (happy-dom, `renderWithIntl`): core kind renders text immediately without a request; a rare kind renders fallback then text after the mocked query resolves; menu open requests once.
- [ ] **Step 2:** run those tests + `scope-size.test.ts` → PASS with the lowered budget; record before/after uk and en KB in the spike file.
- [ ] **Step 3:** live check (controller dispatches a Sonnet browser agent, next start not dev, test account from memory): open a spell with only core kinds, a spell with a rare kind (e.g. a WFRP/zone spell), and open the add-effect menu; confirm no flicker of raw keys, record network calls to `/api/i18n/kind-texts/*` and cache headers. If the stage is not deployed/reachable say so — do not claim verified.
- [ ] **Step 4:** commit `feat(i18n): kind-shard pilot on spell page`.

### Task 8: GATE — report and stop

- [ ] Write the final section of `docs/superpowers/specs/2026-12-10-effect-registry-budgets-spike.md`: KB saved on the pilot (uk/en), flicker yes/no, extra requests, integration cost for other routes, recommendation. **Gate 2:** saved < 5 KB or any flicker/raw key → recommend stop and revert Tasks 6–7 (keep Task 5 report). Commit and report to the owner. Do not start rollout (C1) without a new written "yes" and a new plan.

---

## Part D — ratchets and docs

### Task 9: lower budgets, docs, STATUS

**Files:** `lib/constants/ai.ts` (`schemaToolChars` final), `lib/server/content/__tests__/openapi-limit.ts` (final), `lib/i18n/test/route-budgets.ts` (pilot route if Gate 2 passed), `docs/architecture/{ai,content-api,i18n,abilities}.md`, `docs/STATUS.md`.

- [ ] **Step 1:** re-measure and set each ceiling to measured + ~0.5 (never higher than before). Run `pnpm test:ratchets` and the three touched test families once (foreground, sequential).
- [ ] **Step 2:** docs: `ai.md` — `content_schema` `def`, stub list, `schemaToolChars` vs `toolResultChars`; `content-api.md` — one `OPENAPI_MAX_CHARS`, `factorOneOf`; `i18n.md`/`abilities.md` — shard mechanism only if kept, else a note "spike rejected, see spike report"; add one rule line: "a new effect field/kind adds no budget (AI stubs, OpenAPI base, rare texts on demand)". `docs/STATUS.md` entry. Keep the existing Ukrainian style in docs.
- [ ] **Step 3:** commit `docs: effect registry budgets`.

## Controller checklist after Task 9 (not an implementer task)

- `pnpm cycles`; `pnpm test:ratchets`; tsc via `pnpm exec tsc --noEmit` if no pre-push; one full `pnpm test:run` (check no heavy process first).
- One final Opus review of the branch diff; one `/simplify` agent; then update `docs/` and wait for the owner's "yes" before merging to local `main` (no push). Move spec/plan to `docs/archive/superpowers/` in the merge commit.

## Rough cost (for `/usage` awareness)

Sonnet implementers: Tasks 1–2 (1 dispatch), 3–4 (1), 5 (1), 6–7 (1–2), 8–9 (1); one live-browser Sonnet run; one Opus final review; one simplify agent. Roughly 7–8 agent dispatches in total, smaller than a coverage-epic part. Tasks 5–8 stop early if Gate 1 or Gate 2 fails.
