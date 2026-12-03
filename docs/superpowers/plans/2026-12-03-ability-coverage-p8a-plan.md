# Покриття здібностей Ч8a — зони, стіни, пастки, придушення: план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`.

**Goal:** зони, що рухаються/мають розклад/бар'єри/пастки, стіни з формами/зором/снарядами/укриттям/сегментами HP, придушення магії й станів; дані SRD/Grim + приріст метрики.

**Architecture:** розширення наявних `targeting.zone` (`zoneSchema` → `SpellZoneRuntime`) і `createTerrain` (→ `TerrainCell` + новий `map.wallSegments`); одна нова мутація `zone-move`; атака отримує альтернативну ціль `targetSegmentId`. Рушій — чисті функції в `lib/utils/battle/spell/` і `grid/`.

**Tech Stack:** Next 16, TS strict, Zod, Vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-03-ability-coverage-p8a-zones-walls-traps.md` — читати перед кожною задачею.

## Global Constraints

- Гілка `feat/ability-coverage-p8a`, worktree `../dnd-tracker-zones`. Агенти: лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`), **без** `git stash/reset/checkout/clean`, без повного `test:run`, без repo-wide lint.
- Кожен battle-route: Zod + `runBattleMutation` + `<op>-mutation.ts` у `lib/server/battles/mutations/<op>/`, рядок в `lib/server/battles/operations.ts`, обгортка в `lib/api/battle-ops.ts`; відповідь — дельта.
- Запис `battle_participants.snapshot` → також `snapshotHash` (наявні хелпери роблять це).
- `lib/utils` не імпортує `lib/server`; ядро не називає систему (`=== 'wfrp'` заборонено).
- Тексти — ключі i18n (`messages/{uk,en}`), кирилиця в коді заборонена; помилки — `lib/constants/api-errors.ts`. Нові коментарі — англійською, мінімально.
- Схема: усі нові поля необов'язкові (старі дані валідні без змін).
- Шаблони не публікувати.

## Review Focus

1. Старі зони без нових полів (наявні Moonbeam/Cloudkill у бою під час деплою) — поведінка незмінна; тест «зона без нових полів» у Task 2.
2. Зона, зсунута на клітинку з учасником, що вже отримав `onEnter` цього ходу — повторно не б'є (hitKey); тест у Task 4.
3. Безстрокова пастка + DM-`barrier` без строку: DM-бар'єр (без `zoneId`) і далі прибирається як раніше, пастка — ні; тест у Task 2.
4. Кінець бою/reset прибирає `wallSegments` разом із terrain; тест у Task 7.
5. `onMove` на шляху, що виходить і повертається в зону — рахуються лише кроки, що закінчуються в зоні; тест у Task 3.

---

### Task 1: Схеми й типи

**Files:** Modify `lib/utils/spells/model/schema.ts` (`zoneSchema`, `ZoneTriggerSchema`, `createTerrain` ~:490, `anchoredZone` ~:498, новий ефект `suppressConditions`), `types/battle-grid.ts` (`SpellZoneRuntime` :181, `TerrainCell` :207, `BattleMapConfig` :98), `types/battle.ts` (`ActiveEffect.suppressedUntil?: number`). Test: `lib/utils/spells/model/__tests__/zone-schema-8a.test.ts`.

**Produces:**
```ts
// zoneSchema additions
move?: { feet: number /*5..120*/; by: 'action'|'bonusAction'|'drift' };
onTurnEnd?: ZoneTrigger;
onRound?: Array<{ round: number /*1..20*/ } & ZoneTrigger>; // max 5
onMove?: { perFeet: number /*5..30*/ } & ZoneTrigger;
barrier?: { blocks: 'enter'|'exit'|'both'; who: 'enemies'|'all'|{ tags: string[] } };
hidden?: true; consumeOnFire?: true; suppress?: 'magic';
rounds?: ... // becomes optional
// refine: barrier && move → issue 'spells.zone.barrierMove'
// createTerrain additions
shape: 'cell'|'line'|'ring'|'dome'; radiusFeet?: number /*5..60, required for ring|dome*/;
blocksSight?: boolean; blocksFire?: true; cover?: 'half'|'threeQuarters';
segment?: { feet: number; ac: number; hp: Formula; vulnerable?: DamageType[]; resistant?: DamageType[]; immune?: DamageType[] };
// anchoredZone: suppress?: 'magic'
// new spell effect
{ kind: 'suppressConditions'; conditions: ConditionKey[]; rounds: number }
// runtime
SpellZoneRuntime += { offsets?: GridPoint[]; castRound?: number; move?; onTurnEnd?; onRound?; onMove?; barrier?; hidden?: true; consumeOnFire?: true; suppress?: 'magic' }  // triggers stay in `triggers`
TerrainCell += { blocksFire?: true; cover?: 'half'|'threeQuarters'; segmentId?: string }
interface WallSegment { ac: number; hp: number; maxHp: number; cells: string[]; mods: { vulnerable?: DamageType[]; resistant?: DamageType[]; immune?: DamageType[] }; zoneId?: string; untilRound?: number }
BattleMapConfig += { wallSegments?: Record<string, WallSegment> }
```
Use existing formula/damage-type/condition schemas from the same file — don't redefine.

- [ ] Tests: each new field parses; old Cloudkill/Spike Growth/Antimagic entries from `data/templates/srd-5.2/spells.json` still parse; `barrier+move` rejected; `ring` without `radiusFeet` rejected; `onRound` >5 rejected; zone without `rounds` parses.
- [ ] Implement; `pnpm test:run` the file + `pnpm test:related lib/utils/spells/model/schema.ts`; `pnpm exec tsc --noEmit -p .` may be slow — run once (NODE_OPTIONS=--max-old-space-size=8192).
- [ ] Commit `feat(p8a): zone/terrain schema fields`.

### Task 2: Створення зони, пастки, прострочення

**Files:** Modify `lib/utils/battle/spell/zone-hazard.ts` (`spellZoneHazard` :55, `spellTerrainEffects` :186), `zone-fire.ts` (`fireTrigger` :78), `grid/terrain.ts` (`pruneExpiredTerrain` :138). Test `lib/utils/battle/spell/__tests__/zone-8a-create.test.ts`.

**Consumes:** Task 1 types. **Produces:** `registerZone` copies all new fields + `offsets` (cells − centre) + `castRound`; `zoneHasRuntime(zone): boolean` (triggers || concentration || any new field); `removeSpellZones` reused.

Decisions: no `rounds` → no `untilRound` on cells/runtime. In `pruneExpiredTerrain` a cell without `untilRound` is expired only if `kind==='barrier' && !zoneId` (keeps DM behaviour). `fireTrigger`: when zone `hidden` → clear `hidden` on runtime after first fire; `consumeOnFire` → return map with zone removed via `removeSpellZones` (fire still applies to current target).

- [ ] Tests: zone without new fields → runtime identical to before (snapshot of object keys); zone with a caster and only `hidden` (no triggers) is registered; `offsets` correct for circle r=10; timeless trap survives `pruneExpiredTerrain(map, 99999)`; DM barrier w/o untilRound still pruned; hidden cleared after fire; consumeOnFire removes cells + registry.
- [ ] Implement, run file + `pnpm test:related` on touched files. Commit.

### Task 3: Тригери onTurnEnd, onRound, onMove, drift

**Files:** Modify `lib/utils/battle/spell/zone-triggers.ts` (`zoneTurnStart` :114, `spellZonesMove` :228), `lib/utils/battle/turn/advance-turn.ts` (~:148, after `runAbilities(turnEnd)` for `ending`), `turn/turn-start.ts:315`. Create `lib/utils/battle/spell/zone-schedule.ts`. Test `lib/utils/battle/spell/__tests__/zone-8a-triggers.test.ts`.

**Produces:**
```ts
zoneTurnEnd(input: { map; participants; actorId: string; round; rng; rules }): { participants; map; actions: BattleAction[] }
zoneCasterTurnStart(input: same with casterId): { participants; map; actions }   // onRound + drift
driftZone(map, zone: SpellZoneRuntime, caster: BattleParticipant, rules): BattleMapConfig // pure shift, no triggers
```
Decisions: onTurnEnd hitKey `${zoneId}:end`. onRound `n = round - castRound + 1`, fires for every participant in zone matching `side`, no hitKey. onMove: for each path step whose destination cell is in zone, accumulate `cellFeetOf(rules)`; fires `floor(acc/perFeet)` times per zone, no hitKey. Drift: direction = sign of (centre − caster position) per axis, steps = `feet / cellFeet`; caster at centre → no move; after shift run enter/exit diff via the shared helper from Task 4 (`shiftZone`) — so implement `shiftZone` here and Task 4 reuses it:
```ts
shiftZone(map, zoneId, to: GridPoint): { map; covered: string[]; uncovered: string[] } // participant ids newly inside / now outside
```
`shiftZone` rebuilds cells from `offsets` at `to`, drops off-map cells, keeps terrain flags, updates `centre`.

- [ ] Tests: onTurnEnd fires once for occupant at turn end; onRound fires on round 2 only (Storm of Vengeance schedule 1..4 distinct effects); onMove: 3 steps inside 5-ft grid → 3 fires; path out-and-back counts only in-zone destinations (Review Focus 5); drift moves Cloudkill 10 ft away and applies onEnter to newly covered; caster at centre → no drift; old zone without new fields → no extra actions.
- [ ] Implement, run file + related. Commit.

### Task 4: Мутація zone-move + UI дії

**Files:** Create `lib/utils/battle/spell/zone-move.ts`, `lib/server/battles/mutations/zone-move/zone-move-mutation.ts`, `app/api/campaigns/[id]/battles/[battleId]/zone-move/route.ts` (same shape as `aura-zone/route.ts`); modify `lib/server/battles/operations.ts`, `lib/api/battle-ops.ts`, `lib/constants/api-errors.ts`; hook `lib/hooks/battle/scene/useZoneMove.ts` (+ barrel); UI: action button in the active participant's action panel where spell actions render + map cell pick (reuse spell cast cell-target mode; find it via `grep -rn "pickCell\|targetCell" components/battle`). Tests `lib/utils/battle/spell/__tests__/zone-move.test.ts`, `lib/server/battles/__tests__/mutations/zone-move-mutation.test.ts` (pattern: `aura-zone-mutation.test.ts`).

**Produces:**
```ts
moveZone(input: { map; participants; zoneId: string; actorId: string; isDM: boolean; to: GridPoint; round; rng; rules }):
  { ok: true; map; participants; actions } | { ok: false; error: ApiErrorKey }
```
Validation order: zone exists → has `move` and `by !== 'drift'` → actor is `casterId` or isDM → actor's turn (DM exempt) → action/bonus action available (spend via existing action-economy helper used by `bonus-action`) → distance centre→to ≤ feet → `to` on map. Then `shiftZone`, `onEnter` for covered (hitKey zone — Review Focus 2), `onExit` for uncovered.
Zod: `{ zoneId: z.string().min(1), to: gridPointSchema }`. Update OpenAPI budget/route-namespaces only if ratchets require (`pnpm openapi` script — check `package.json`).

- [ ] Tests (engine): moves shape; spends bonus action; second move same turn fails `zoneMoveNoAction`; non-caster fails; too far fails; covered participant already hit this turn not hit again. (mutation): 200 delta for caster, 403/400 per error.
- [ ] UI: button «zones.move» visible only for caster with movable zone in own turn; i18n keys uk/en.
- [ ] Run tests, commit.

### Task 5: Бар'єри в пошуку шляху

**Files:** Modify `lib/utils/battle/grid/path.ts` (`searchPaths`), create `lib/utils/battle/spell/zone-barrier.ts`. Test `lib/utils/battle/spell/__tests__/zone-barrier.test.ts`.

**Produces:** `barrierBlocks(map, participants, mover, from: GridPoint, to: GridPoint): boolean` — for each zone with `barrier`: inA/inB via zone cells; enter = !inA&&inB, exit = inA&&!inB, both = inA!==inB; `who`: enemies = mover side ≠ caster side; all; tags = mover has any tag (reuse tag reader used by Part 4 filters — `grep -rn "creatureTags" lib/utils/abilities`). `searchPaths` skips such steps (only when map has barrier zones — fast path).
- [ ] Tests: Antilife Shell (enemies, enter) blocks enemy, lets ally; Forcecage (all, both) traps occupant; Magic Circle tags fiend blocks fiend only; no barriers → path identical.
- [ ] Commit.

### Task 6: Стіни — форми, зір, снаряди, укриття

**Files:** Modify `zone-hazard.ts` (`spellTerrainEffects` shapes), `grid/geometry.ts:172`, `vision/shadowcast.ts:102`, `fog/reveal.ts:31`, `grid/line-of-fire.ts`, `attack-phase/run-attack-phase.ts` (~:100/237/404 cover). Create `lib/utils/battle/grid/ring.ts`. Test `lib/utils/battle/grid/__tests__/walls-8a.test.ts`.

**Produces:** `ringCells(centre: GridPoint, radiusCells: number, grid: GridKind): GridPoint[]` (perimeter: cells with distance == r by grid metric); `coverAcBonus(map, from: GridPoint[], to: GridPoint[]): 0|2|5` (max over cells crossed by the line, excluding attacker's own cells).
Decisions: `blocksSight` default `true` for wall; `false` → shadowcast/reveal treat the cell transparent, movement still blocked. `blocksFire` cell: passable (not wall kind; use `kind:'hazard'`-less plain cell with flag), `lineOfFire` blocked only for ranged attacks. Cover: bigger of creature cover and `coverAcBonus` — no stacking.
- [ ] Tests: ring r=2 square grid count; dome sets blocksSight; Wall of Force (`blocksSight:false`) blocks move, not sight; Wind Wall blocks ranged, not melee/move; Blade Barrier three-quarters → +5 AC on a line through it, 0 when not crossed.
- [ ] Commit.

### Task 7: Сегменти стін і атака по них

**Files:** Create `lib/utils/battle/grid/wall-segments.ts`; modify `zone-hazard.ts` (segment slicing), attack mutation schema/handler in `lib/server/battles/mutations/attack/attack-mutation.ts` + route schema, `grid/terrain.ts` (prune + `removeSpellZones` also drop segments), reset/post-mutation cleanup (`post-mutation.ts:105`, `reset-mutation.ts:13`); UI: attack wizard target list + segment HP bar on map. Tests `lib/utils/battle/grid/__tests__/wall-segments.test.ts`, attack mutation test.

**Produces:**
```ts
sliceSegments(cells: string[], perSegment: number, base: Omit<WallSegment,'cells'>): Record<string, WallSegment>
attackSegment(input: { map; attacker; attack: BattleAttack; segmentId: string; rng; rules }):
  { map; log: BattleAction[]; hit: boolean; damage: number }
applySegmentDamage(seg: WallSegment, amount: number, type: DamageType): WallSegment | null // null = destroyed
```
Decisions: segment id `${zoneId ?? castKey}:s${i}`; hp formula rolled once at cast (shared for all segments); attack: d20 + existing attack bonus calc for the attacker's attack vs `ac`, no advantage sources, no crits effects, no riders/on-hit triggers; damage roll uses the attack's dice; immune→0, resistant→half(floor), vulnerable→double. Destroyed → remove cells (`segmentId`) and segment. Mutation input: `targetSegmentId` XOR participant target (Zod refine). Spends the attack like a normal one.
- [ ] Tests: 30-ft wall at 5-ft cells, 10-ft segments → 3 segments of 2 cells; fire vs ice vulnerable doubles; destroyed segment frees cells (path passes); reset/combat end clears `wallSegments` (Review Focus 4); mutation rejects both targets set.
- [ ] Commit.

### Task 8: Придушення

**Files:** Create `lib/utils/battle/spell/suppress.ts`; modify `lib/utils/abilities/engine/...collectModifiers` (find via `grep -rn "export function collectModifiers" lib`), anchored-zone creation (`anchored-zone.ts`) to carry `suppress`, condition readers (central `hasCondition`/active-conditions helper — `grep -rn "export function hasCondition" lib/utils`), spell effect applier for `suppressConditions` (where `spellEffects` kinds are dispatched — `grep -rn "case 'applyCondition'" lib/utils/battle/spell`). Test `lib/utils/battle/spell/__tests__/suppress.test.ts`.

**Produces:** `suppressedAt(map, participants, p): boolean` (inside any zone/anchoredZone with `suppress:'magic'`); `isSuppressedEffect(effect, p, ctx): boolean` (effect source is a spell AND caster ≠ zone owner AND `suppressedAt`); `suppressConditionsEffect(target, { conditions, rounds }, round)` sets `suppressedUntil = round + rounds` on matching active effects.
Decisions: suppression is a read-time filter (no mutation of effects when entering zone) — leaving the zone restores automatically. `collectModifiers` receives `map`/participants through its existing context object; if it has no map, add optional `suppressed?: (effect) => boolean` param filled by battle callers. Condition readers skip effects with `suppressedUntil >= round`.
- [ ] Tests: Bless on target inside Antimagic → no bonus; leaves zone → bonus back; zone owner's own spell effects stay; Calm Emotions suppresses frightened for 10 rounds then returns.
- [ ] Commit.

### Task 9: Редактор, describe, i18n, whats-new

**Files:** `components/spells/form/effects/ZoneTriggerEditor.tsx` (+ zone settings editor next to it), `components/spells/form/effects/editors/CreateTerrainEditor.tsx`, anchoredZone editor, new `SuppressConditionsEditor` in the same editors folder (register like siblings), `lib/utils/spells/editor/spell-only.ts`, `lib/utils/abilities/registry/effects/describe-spell-only.ts`, `messages/{uk,en}/*.json` (namespace used by these editors), `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json`. Tests: existing editor tests folder — add round-trip test for new fields (form state → spell JSON → form).
- [ ] Editors expose every Task 1 field; logic in hooks/editor model, components only render. describe lines: «рухається на N фт (дія/бонусна/дрейф)», бар'єр, пастка, кожні N фт, щораунду, сегменти AC/HP, укриття, придушення.
- [ ] Run related tests + `pnpm exec eslint --fix` on touched files. Commit.

### Task 10: Дані SRD/Grim + метрика + переклад

**Files:** `scripts/srd/overrides/*.ts` (find existing entry per spell), regenerate `data/templates/srd-5.2/spells.json` (+ monsters for Create Whirlwind) via the existing srd build script (`grep -n "srd" package.json`), `data/templates/grim-d100/spells.json`, `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, SRD uk dictionary (where 9a added 81 entries — `git log -p --stat 3b97b2dd4 -- '*uk*'` to locate).
- [ ] Encode the spell list from spec §5 (each as faithful to SRD 5.2 text as the fields allow). Grim ZC: verify `ZoneTriggerSchema.effects` accepts WFRP conditions; if not — allow same effect union as `spellEffects`, test, then data.
- [ ] Update verdicts (remove closed keys; FULL when no keys left); run `pnpm content:coverage --template srd-5.2` and `--template grim-d100`, record before/after.
- [ ] Translate new uk entries. Run `scripts/srd/__tests__/spell-coverage.test.ts` + template schema tests. Commit.

### Task 11 (controller): ворота й документи
- [ ] Ratchets: system-surface, system-core-imports, ui-scale, scope-size, route-namespaces, openapi, statblock-guard, fields-contract (via `pnpm test:ratchets` / named scripts).
- [ ] One full `pnpm test:run`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`.
- [ ] Opus review of the branch → one fix wave; `/simplify`.
- [ ] Docs: `docs/architecture/battle.md` (zones section, 600→14400), `map-modes.md` (walls/segments), `docs/STATUS.md` (coverage delta, tails, light → 8c, storedSpell deferred).
