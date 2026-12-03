# Ability coverage Part 8b — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** forced movement modes, ranged/passenger teleport, granted movement modes, off-map states (banish/ethereal/engulfed) with return; then data fill + coverage.

**Architecture:** extend existing `push` and `teleportSelf` with optional fields (old rows unchanged); new passive ability effect `movementMode` read by one pure reader; new ability effect `leaveMap` that attaches an `ActiveEffect.offMap` marker — off-map state is derived (`offMapOf`), return happens in a post-mutation sweep when the marker disappears.

**Tech:** TypeScript strict, Zod, Vitest, next-intl. Worktree `../dnd-tracker-moves`, branch `feat/ability-coverage-p8b` (off 8a tip f0b2c0688).

**Spec:** `docs/superpowers/specs/2026-12-03-ability-coverage-p8b-movement.md`

## Global Constraints

- Core names no system/module; no new entries in `ratchets/system-*-exempt.json`.
- Effects read only via `collectModifiers`/`runAbilities`; `abilities` column only via `lib/utils/abilities/read.ts`.
- Every new/extended effect: Zod schema + registry (`fields`/`describe`/`apply`) + editor + i18n keys in `uk` AND `en` + human summary.
- Battle state only via `runBattleMutation`; responses are deltas; `snapshot` with `snapshotHash`.
- New JSONB fields optional; no DB migrations.
- Comments English, minimal. No Cyrillic in code (i18n ESLint).
- Agents: run only targeted tests (`pnpm test:run <file>`), never full suite; no `git stash/reset/checkout/clean`; commit per task.
- Data only in template sources (`scripts/srd/overrides/*`, `scripts/templates/grim-d100/`, `scripts/templates/heroes-homm/`); templates are NOT published.

**Ruling vs spec:** `leaveMap.returnTo` dropped (YAGNI) — return is always "stored position (engulfed: host's position); if it doesn't fit → nearest free cell". Engulfed stored position is not updated while the host moves; it is resolved from the host at return time.

## Review Focus

1. Old `push` rows (no `mode`) and old `teleportSelf` (no `feet`) behave exactly as before — test in T1/T2.
2. Return onto an occupied cell (another creature stepped on the origin) never overlaps — nearest free cell (BFS up to map bounds, never an overlap) — test in T4.
3. Host dies/leaves while engulfing → swallowed creature returns next to the host's last position, not at its own stale origin — test in T4.
4. Off-map participant can't be targeted via API (server target validation), not just hidden in UI — test in T4.
5. Banished participant whose effect expires at its own turn start takes that turn normally (return before skip check) — test in T4.

---

### Task 1: `push` modes + barriers + teleport flag

**Files:** `lib/utils/abilities/schema/effects.ts` (`PushSchema`), `lib/utils/abilities/registry/effects/push.ts`, `lib/utils/abilities/registry/effects/index.ts` (fields), `lib/utils/battle/grid/push.ts`, `messages/{uk,en}/{abilityRegistry,abilityText}.json`; tests `lib/utils/battle/grid/__tests__/push-modes.test.ts`, `lib/utils/abilities/registry/effects/__tests__/push-modes.test.ts`.

**Interfaces — produces:**
- `PushSchema` += `mode?: 'away'|'toward'|'toCell'`, `teleport?: true`.
- `grid/push.ts`: `towardStep(to, at, grid): GridPoint`; `forceMove(map, participants, target, opts: { mode; from: GridPoint; to?: GridPoint; cells: number; teleport?: boolean; rules?: Ruleset }): { position: GridPoint; steps: number }`. `pushAway` becomes `forceMove` with `mode:'away'` (keep export as thin wrapper if other callers exist).
- `toward`: step toward caster anchor, stop when footprints adjacent (or blocked). `toCell`: step toward `to` (cast `params.aim`, read from `input.ctx` — find where spell aim reaches ability effect apply; if not reachable, add optional `aim?: GridPoint` to `EffectApplyInput` populated by the spell cast path), total ≤ `cells`. `teleport`: place directly at `to` (toCell) if distance ≤ `cells` and `canStand`; else no move.
- Stepping checks `barrierStepper(map, participants, target, rules)` per step (stop before crossing).
- Log: existing `push`/`pushNowhere` keys + `pull`, `moveTo`, `teleportTarget`. `describe`: `summary.effects.push|pull|moveTo|teleportTo` with `{feet}`.

Tests: old row `{kind:'push',feet:10,from:'caster'}` result identical to before; toward stops adjacent; toCell stops at `cells`; teleport ignores wall between; teleport onto occupied → no move + log; barrier `blocks:'enter'` stops away-push at edge; schema accepts old row.

- [ ] tests → impl → targeted run → commit `feat(p8b): push modes toward/toCell/teleport, barrier-aware forced moves`

### Task 2: `teleportSelf` range + passenger

**Files:** `lib/utils/spells/model/schema.ts` (`TeleportSelfSchema`), `lib/utils/battle/spell/cast/move-self.ts` (`teleportTo`), `lib/utils/battle/spell/cast/resolve-effects.ts`, cast validation on server (find where `aim` is validated for spells — `lib/server/battles/mutations/cast*`), aim highlight in the cast map-targeting UI (find the hook that computes aim-able cells), `components/spells/form/effects/editors/TeleportSelfEditor.tsx`, `lib/utils/spells/editor/spell-only.ts`, `lib/utils/abilities/registry/effects/describe-spell-only.ts`, `lib/constants/api-errors.ts`, `messages/{uk,en}/{editors,battleLog,errors,abilityRegistry}.json`; tests next to `move-self`.

**Interfaces — produces:** `TeleportSelfSchema` += `feet?: number` (int 5..1000, multipleOf 5), `passenger?: true`. `teleportTo(map, ps, moverId, cell, opts?: { maxCells?: number; passengerId?: string })`. Distance = grid distance (reuse the existing grid distance helper used by spell range). Server: aim beyond `feet` → 400 with new api error key `teleportOutOfRange`. Passenger = the cast's primary target if it is an ally and adjacent to the caster before the move → `adjacentFreeCell` around the destination; else ignored with log line.

Tests: no `feet` → unchanged; beyond range → blocked (engine) and server error; passenger lands adjacent; non-adjacent passenger stays.

- [ ] tests → impl → targeted run → commit `feat(p8b): teleportSelf range and passenger`

### Task 3: `movementMode` effect + reader + pathing

**Files:** `lib/utils/abilities/schema/effects.ts`, `registry/effects/index.ts` (+ `registry/effects/movement-mode.ts`: describe only; passive like flags), create `lib/utils/battle/grid/movement-modes.ts`, `lib/utils/battle/grid/path.ts`, `lib/utils/battle/spell/target-filter.ts`, zone `onMove` damage (`zone-triggers.ts`/where `onMove` fires — flyers skip), i18n; tests `grid/__tests__/movement-modes.test.ts`, `path` test.

**Interfaces — produces:**
- `MovementModeSchema = { kind:'movementMode', mode:'fly'|'climb'|'swim'|'hover', feet?: int 5..240 multipleOf 5 }` (no target; passive, collected like flags).
- `movementModes(p: BattleParticipant): Partial<Record<'fly'|'climb'|'swim'|'hover', number | true>>` — statblock `battleData.movement` merged with `collectModifiers` entries; numeric max; `feet` absent = walking speed.
- `canFly(p): boolean`.
- `path.ts`: `baseMovement` = max(walk, fly) when flying; flying mover ignores difficult terrain (same branch as `ignoresDifficultTerrain`).

Tests: statblock fly 60 + granted fly 30 → 60; granted fly without feet = walk speed; budget uses fly; difficult cell cost 1 for flyer; `IMMOBILIZED` still 0; target-filter "flying" reads granted fly; Spike Growth onMove doesn't hit flyer.

- [ ] tests → impl → targeted run → commit `feat(p8b): movementMode effect, movementModes reader, flying paths`

### Task 4: `leaveMap` engine (off-map state + return)

**Files:** `lib/utils/abilities/schema/effects.ts`, `registry/effects/index.ts` + `registry/effects/leave-map.ts` (apply, follow `applyCondition` in `registry/effects/state/index.ts` for duration/concentration/linking), `types/battle.ts` (`ActiveEffect.offMap?`), create `lib/utils/battle/participant/off-map.ts`, `grid/occupancy.ts` (`isOnMap`/occupied filter), target validation (find shared target-legality helper used by attack/cast/ability routes — add one check), `turn/turn-start.ts` (banish skip; engulfed dot), `pipeline/post-mutation.ts` (`withPlacement` → `settleReturns`), fog/player view filter (`fog-view.ts` — hide off-map for players), host death sweep (where `clearFallenEffects` runs); tests in `participant/__tests__/off-map.test.ts`, `pipeline/__tests__/settle-returns.test.ts`.

**Interfaces — produces:**
- `LeaveMapSchema = { kind:'leaveMap', mode:'banish'|'ethereal'|'engulfed', duration: DurationSchema, escape?: { ability: AbilityKey, dc: int 5..30 }, dot?: { amount: Amount, damageType: string }, ...target }`.
- `ActiveEffect.offMap?: { mode; hostId?: string; escape?; dot? }` (`hostId` = applier for `engulfed`).
- `off-map.ts`: `offMapOf(p): ActiveEffect['offMap'] | undefined`; `isOffMap(p): boolean`; `canInteract(a, b): boolean` (both on map; or both ethereal; or engulfed↔its host); `returnCell(map, ps, p, anchor: GridPoint): GridPoint` (anchor if fits else BFS nearest free with `fits`).
- `settleReturns(before: BattleParticipant[], after: BattleParticipant[], map): BattleParticipant[]` — for each p off-map in `before` and not in `after`: anchor = host's position (engulfed, host from the removed effect's `hostId`, taken from `before`) else own position → `returnCell`; emits `movedEvent({forced:true})` via the result events.
- Host gone (dead/off-map/removed) → engulfed effects with that `hostId` removed via `removeEffects` in the same sweep as `clearFallenEffects`.
- Turn start: `banish` → `skipTurn` (after duration ticks, so an expiring banish returns first); `engulfed` with `dot` → damage via existing damage primitive + `applyDamageConsequences`.

Tests: Review Focus 2–5; occupancy ignores off-map; ethereal↔ethereal interact, ethereal↔normal not; player view omits banished.

- [ ] tests → impl → targeted run → commit `feat(p8b): leaveMap off-map state, turn skip, dot, settle returns`

### Task 5: escape, UI, editor, whats-new

**Files:** `systems/d20/rules/actions/grapple/escape.ts` (`escapableEffect` also returns effects with `offMap.escape`; ability from `escape.ability`, `escapeAgainstDc` with that dc; success → `removeEffects` → return by T4 sweep), map token render (DM: semi-transparent; players: hidden — find token layer in `components/battle/map/`), initiative list badge (`components/battle/` initiative row), `AbilityListEditor` fields for `leaveMap`/`movementMode`/push mode (via registry `fields`), `lib/onboarding/whats-new.ts` + `messages/{uk,en}/whatsNew.json`, other i18n; tests for escape + a happy-dom render test of the badge.

- [ ] tests → impl → targeted run → commit `feat(p8b): off-map escape, token/initiative UI, editors, whats-new`

### Task 6: data fill + coverage

**Files:** `scripts/srd/overrides/{spells,spells-utility,monster-actions}.ts` → regenerate `data/templates/srd-5.2/*.json` (find the generator script in `package.json`/`scripts/srd`), `data/templates/srd-5.2/i18n/uk.json`, `scripts/templates/grim-d100/` (Falling Star, Burrow Pool, Dark Door, Lattice Snare if expressible), `scripts/templates/heroes-homm/` («Телепортація» → `push{mode:'toCell',teleport:true}`), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`.

Encode (spec §6): Misty Step (feet 30), Dimension Door (500, passenger), Telekinesis (toCell 30), Fly/Levitate/Spider Climb/Gaseous Form/Alter Self/Wind Walk (movementMode via timed grant), Jump (extraMovement), Banishment/Imprisonment/Maze (banish; Maze escape int 20), Blink/Etherealness (ethereal), Swallow ×5 + Engulf ×2 + Whelm (engulfed + dot + escape), gold dragon Banish, Conjure Infernal Chain/Create Whirlwind (toward), Radiant Teleport (teleport self/aim). Remove closed keys in `verdicts.json`; FULL where none left. Run `pnpm content:coverage --template srd-5.2`, `grim-d100`, `heroes-homm`; record before/after in the ledger.

- [ ] edit → regenerate → schema validation test for templates (existing template tests) → coverage → commit `data(p8b): movement/teleport/off-map spells and monster actions`

### Finish (controller)

Ratchets → one full `pnpm test:run` → `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit` → `pnpm cycles` → `pnpm lint:dirs --changed main` → one Opus review → fix wave → `/simplify` → `docs/architecture/{abilities,battle,map-modes}.md`, `docs/STATUS.md` (coverage delta), epic plan.
