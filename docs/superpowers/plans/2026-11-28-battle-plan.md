# План бою (тригери ДМ) — план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ задає в бою тригери «коли X → зробити Y»; сервер перевіряє їх у пайплайні мутацій і застосовує сам (`auto`) або ставить у чергу на підтвердження (`ask`).

**Architecture:** План — колонка `battle_scenes.plan Json?`, вантажиться в `meta.plan`. Чистий рушій `lib/utils/battle/plan/` (`detectEvents` → відбір → `applyPlanAction`) викликається в `runGuardedBattleOperationCore` між `guardTurnOrder` і `withPlacement`; дії плану — ті самі чисті ядра, що й наявні мутації карти/резерву (виносимо їх у `lib/utils`). Нові мутації `plan-update`/`plan-resolve` через `battleOps`; план і рядки «План: …» бачить лише ДМ.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Prisma 6 / Postgres, Zod, TanStack Query, next-intl, Pusher, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-battle-plan-design.md` (коміт 33da62108). Spec не переобговорюється; відхилення нижче в «Рішення плану».

## Global Constraints

- Міграція **expand-only**: лише `ALTER TABLE battle_scenes ADD COLUMN plan JSONB` (нових таблиць немає, RLS не потрібна).
- Ліміти: ≤ 30 тригерів, 1..10 дій на тригер, `label` ≤ 80, `message.text` ≤ 500, `percent` 1..99.
- `mode` за замовчуванням `'ask'`, `repeat` за замовчуванням `false`.
- Фон у `plan` — лише `https://…` або `/battle-maps/…`, ніколи `data:` (egress).
- Ядро не називає систем: жодних `kind`/`=== 'wfrp'`; HP — `hpRatio`, вибуття — `isUp`/`isDown`, смерть — `CombatStatus.DEAD`, сторона — `originalSide`.
- `plan` і рядки логу «План: …» **ніколи** не йдуть гравцям (публічна дельта, публічна сцена, `GET /events`).
- i18n: тексти в `messages/{uk,en}/battlePlan.json` + `battleLog.json`; у не-React коді — ключі (`textRef`); кирилиця в коді заборонена; нові коментарі англійською, мінімальні.
- Імпорти лише `@/…`; шари: компонент → хук → `lib/api`; query keys — фабрики з `keys.ts`.
- Тести агенти **пишуть, але не запускають**. Один повний прогін `pnpm test:run` наприкінці кожної частини (контролер, не паралельно з lint). Lint — `pnpm exec eslint --fix <touched files>` у задачі.
- Після додавання файлів у `lib/utils/battle/plan/` перевірити `pnpm cycles` (ратчет).

## Рішення плану (уточнення spec за кодом)

1. **Посилання на учасників у `PREPARED`.** Runtime-id учасника народжуються на `start` (`${sourceId}-${n}-${Date.now()}`), тож у підготовленому бою `participantId` у плані — **слот-посилання** `slot:<sourceId>:<instanceNumber>` (герой — `instanceNumber` 0; юніт — 1..quantity). `startMutation` переписує їх у runtime-id через `bindPlanRefs` (`sourceId` + `instanceNumber` у `basicInfo`); незнайдене посилання вимикає тригер (`enabled: false`) і пише DM-рядок `battleLog.dm.planUnbound`. В `ACTIVE` посилання — runtime-id.
2. **Фон із файлу.** Тіло `plan-update` приймає `background.url` за `mapBackgroundSchema` (може бути `data:`); мутація вантажить його `resolveMapBackgroundForPersistence` і зберігає URL. Збережена схема `battlePlanSchema` `data:` відхиляє.
3. **API-обгортки.** Замість окремих функцій у `lib/api/battles.ts` — два рядки реєстру `battleOps` (`planUpdate`, `planResolve`) + `makeBattleHook` — так у кодовій базі додається будь-яка бойова операція (`docs/architecture/battle.md`, «Page → mutation»).
4. **DM-only рядки логу.** Механізму прихованих подій немає: додаємо `details.dmOnly: true` (`BattleAction.dmOnly`), `redactLogForPlayers` такі записи **відкидає**. Через `changed: true` ДМ уже автоматично отримує повну дельту в `private-battle-dm-<id>`.
5. **Утримання перемоги.** `checkVictoryConditions(order, reserve, rules, opts?: { hold?: boolean })`: коли був би результат і `hold` — `{ result: null, awaiting: 'victory'|'defeat', message: battleLog.victory.planPending }`. Гравці не бачать `plan`, тому сцена/дельта несуть публічний `planHold: boolean` (лише «є невирішені пункти», без змісту).
6. **Музика.** `audio` повертається з рушія як побічний ефект; ядро після `saveBattle` викликає новий необов'язковий `deps.planAudio(campaignId, battleId, cmd)`, реалізований винесеною з `audioBattleRecord` функцією `writeBattleAudioCommand` (без rate limit; помилка логується, мутацію не валить).
7. **`plan-update` без події** не пише знімок — і не треба: `state` міняється лише в мутаціях із подіями (`planFired`/`planPending`/`plan-resolve`), тож знімки покривають усі зміни `state`.

## Review Focus

1. **Тригер у мутації гравця** (атака гравця вбиває боса): спрацьовує, але гравець не бачить ні `plan`, ні рядка «План: …», ні тексту `message` з `audience: 'dm'`; бачить наслідки (підкріплення, дощ).
2. **Учасник з плану зник** (видалений ДМ, вже виведений вручну, слот прибрано з налаштувань): `plan-update` відхиляє, `auto` і `plan-resolve` пропускають дію з DM-рядком, бій не падає.
3. **Клітинки зайняті/стіни** для `revealReserve.cells` і `terrain`: зайнята клітинка появи → найближча вільна; усі клітинки терену непридатні → дія пропускається з DM-рядком (не `BattleRuleError`, як у ручному `map-terrain`).
4. **Відкат після спрацювання**: `fired`/`pending` повертаються до стану до мутації, тригери (правки ДМ) лишаються; повторний прохід раунду знову спрацьовує тригер.
5. **Бій без карти** (`meta.map === null`): дії карти (`weather`/`motion`/`background`/`terrain`, `cells`) пропускаються з DM-рядком, `revealReserve` працює.

Кожен пункт має тест у задачі-власнику (позначено «RF1..RF5»).

---

## Частина 1. Ядра, міграція, типи

### Task 1: Чисті ядра карти (`weather`, `motion`, `background`, `terrain`)

**Files:**
- Create: `lib/utils/battle/map-ops/scene-ops.ts`
- Modify: `lib/server/battles/mutations/map-weather/map-weather-mutation.ts`, `map-motion/map-motion-mutation.ts`, `map-background/map-background-mutation.ts`, `map-terrain/map-terrain-mutation.ts`
- Test: `lib/utils/battle/map-ops/__tests__/scene-ops.test.ts`

**Interfaces — Produces:**
```ts
export function applyWeather(map: BattleMapConfig, weather: WeatherKind | null): BattleMapConfig;
export function applyMotion(map: BattleMapConfig, motion: MotionConfig | null): BattleMapConfig;
export function applyBackground(map: BattleMapConfig, url: string | null): BattleMapConfig; // drops backgroundCols/Rows/gridOffset
export type TerrainPaint = MapTerrainBody['terrain']; // non-null branch of mapTerrainSchema
export function applyTerrainCells(
  map: BattleMapConfig,
  participants: BattleParticipant[],
  cells: string[],            // already canonical "x:y"
  terrain: NonNullable<TerrainPaint>,
  round: number
): { map: BattleMapConfig; kept: string[]; skipped: string[] };
export const canonicalCells: (keys: string[]) => string[]; // dedupe + cellKey(parseKey)
```

- [ ] **Step 1:** Тести `scene-ops.test.ts`: weather set/clear; motion set/clear; background скидає `backgroundCols/backgroundRows/gridOffset` і ставить `null`; `applyTerrainCells` — wall на зайнятій клітинці → у `skipped`, hazard на зайнятій → у `kept`; out-of-bounds → `skipped`; barrier `rounds: 2` у раунді 3 → `untilRound: 4`; наявний `zoneId`/`obscured`/`blocksSight` зберігається; `canonicalCells(['05:6','5:6'])` → `['5:6']`.
- [ ] **Step 2:** Перенести тіла: `mapWeatherMutation`/`mapMotionMutation` → `applyWeather`/`applyMotion`; у `createMapBackgroundMutation` після `resolveMapBackgroundForPersistence` → `applyBackground(map, resolved.background ?? null)`; у `mapTerrainMutation` гілку `terrain !== null` → `applyTerrainCells`, мутація кидає `BattleRuleError(REJECT.mapOccupied)` коли `kept.length === 0` і повертає `response: { skipped }` як зараз. Гілки `eraseZone`/`terrain: null` лишаються в мутації. `parseKey` переїжджає в `scene-ops.ts`.
- [ ] **Step 3:** Наявні тести мутацій (`grep -rl "map-terrain\|map-weather\|map-motion\|map-background" lib/server/battles/**/__tests__`) не змінювати — вони мусять лишитися зеленими.
- [ ] **Step 4:** `pnpm exec eslint --fix` на змінені файли; commit `refactor(battle): extract pure map scene ops for battle plan`.

### Task 2: Ядро виведення з резерву + розстановка в клітинки

**Files:**
- Create: `lib/utils/battle/participant/reveal.ts`
- Modify: `lib/server/battles/mutations/reveal-participant/reveal-participant-mutation.ts`
- Test: `lib/utils/battle/participant/__tests__/reveal.test.ts`

**Interfaces — Produces:**
```ts
export interface RevealInput {
  participants: BattleParticipant[]; pending: BattleParticipant[];
  turnIndex: number; round: number; map: BattleMapConfig | null; rules: Ruleset; rng: Rng;
}
export function revealReserve(
  input: RevealInput, ids: string[], opts: { strict: boolean }
): { participants: BattleParticipant[]; pending: BattleParticipant[];
     events: NewBattleEvent[]; revealed: string[]; missing: string[] };
// strict: missing id -> BattleAccessError(404, BATTLE_RESERVE_NOT_FOUND) (current behavior); non-strict: collected in `missing`
export function placeAtCells(
  map: BattleMapConfig, participants: BattleParticipant[], ids: string[], cells: string[]
): BattleParticipant[];
// i-th revealed -> cells[i % cells.length]; taken/blocked -> nearestStandable(map, placedSoFar, p, cell); null -> no position (withPlacement places it)
```

- [ ] **Step 1:** Тести: виведення двох — вставлені після поточного (з урахуванням `revealPending`), прапорець `reserved` знято, ініціатива порахована; `strict` + невідомий id → 404; non-strict → `missing: ['x']`, решта виведені; `revealed: []` → `events: []`. `placeAtCells`: вільна клітинка → позиція; зайнята іншим → сусідня вільна; 3 істоти на 1 клітинку → 3 різні клітинки поруч.
- [ ] **Step 2:** Перенести тіло `revealParticipantMutation` у `revealReserve` (`insertAfterCurrent`, `modeEnter`, `runJoinTriggers`, `calculateInitiative`, події `battleLog.dm.revealed[With]`); мутація = `revealReserve({...ctx-поля, rng: rngOf(ctx)}, body.participantIds, { strict: true })`.
- [ ] **Step 3:** eslint; commit `refactor(battle): extract reserve reveal core`.

### Task 3: Міграція, типи, схеми, завантаження

**Files:**
- Create: `prisma/migrations/20261229000000_battle_plan/migration.sql`, `types/battle-plan.ts`, `lib/schemas/battle-plan.ts`
- Modify: `prisma/schema/core.prisma` (модель `BattleScene`: `plan Json?` поруч з `audio`), `lib/utils/battle/store/types.ts` (`BattleMeta.plan?: BattlePlan | null`, `ScenePatch.plan?: BattlePlan | null`), `lib/server/battles/store/load-battle.ts` (select `plan: true`, `meta.plan = parsePlan(row.plan)`)
- Test: `lib/schemas/__tests__/battle-plan.test.ts`

```sql
ALTER TABLE "battle_scenes" ADD COLUMN "plan" JSONB;
```

**Interfaces — Produces** (`types/battle-plan.ts`, точно як у spec, плюс):
```ts
export type PlanRef = string;                    // runtime id or `slot:<sourceId>:<n>`
export type Who = { side: 'ally' | 'enemy' } | { participantId: PlanRef } | 'any';
export type PlanEvent = …; PlanCondition = …; PlanAction = …;  // verbatim from spec
export interface PlanTrigger { … }                // verbatim from spec
export interface PendingPlanItem { id: string; triggerId: string; firedAt: { round: number; seq: number } }
export interface BattlePlan { triggers: PlanTrigger[]; state: { fired: Record<string, number>; pending: PendingPlanItem[] } }
export const EMPTY_PLAN_STATE: BattlePlan['state'];
```
`lib/schemas/battle-plan.ts`:
```ts
export const PLAN_LIMITS = { triggers: 30, actions: 10, label: 80, text: 500 } as const;
export const planTriggerSchema: ZodType<PlanTrigger>;      // mode default 'ask', repeat default false, enabled default true
export const battlePlanSchema: ZodType<BattlePlan>;        // stored shape; background url: https:// | /battle-maps/ only
export const planUpdateBodySchema;                         // { triggers: PlanTriggerInput[] }, background via mapBackgroundSchema (data: allowed)
export const planResolveBodySchema;                        // { itemId: string; apply: 'all' | 'none' | number[] }
export function parsePlan(raw: unknown): BattlePlan | null; // safeParse, invalid -> null (never throws on load)
```
Перевикористати: `weatherKindSchema`, `motionConfigSchema` (експортувати з `lib/schemas/battles.ts`), `mapTerrainSchema.shape.terrain` (non-null) для `terrain`, `/^\d+:\d+$/` для клітинок (≤ 400).

- [ ] **Step 1:** Тести схем: дефолти `mode: 'ask'`/`repeat: false`/`enabled: true`; 31 тригер → помилка; 0 і 11 дій → помилка; `percent: 0`/`100` → помилка; `background: 'data:image/png;base64,AA=='` → `battlePlanSchema` відхиляє, `planUpdateBodySchema` приймає; `message.text` 501 символ → помилка; `parsePlan({garbage})` → `null`.
- [ ] **Step 2:** Міграція + `core.prisma`; `pnpm exec prisma migrate dev --name battle_plan` локально (перейменувати теку на `20261229000000_battle_plan`, якщо дата інша — головне, щоб вона була останньою). `pnpm exec prisma generate`.
- [ ] **Step 3:** Типи, схеми, `meta.plan` у `load-battle.ts`.
- [ ] **Step 4:** `pnpm exec tsc --noEmit -p .` (лише перевірка типів); eslint; commit `feat(battle-plan): plan column, types and schemas`.

**Кінець частини 1:** контролер запускає `pnpm test:run` один раз (очікування: наявні тести `reveal-participant`, `map-*` зелені без змін) + `pnpm cycles`.

---

## Частина 2. Рушій і пайплайн

### Task 4: Події й умови (`detectEvents`, `conditionsHold`)

**Files:**
- Create: `lib/utils/battle/plan/events.ts`, `lib/utils/battle/plan/conditions.ts`, `lib/utils/battle/plan/subjects.ts`
- Test: `lib/utils/battle/plan/__tests__/events.test.ts`, `conditions.test.ts`

**Interfaces — Produces:**
```ts
export interface PlanFrame { participants: BattleParticipant[]; round: number; turnIndex: number }
export type DetectedEvent =
  | { type: 'roundStart' | 'roundEnd'; round: number }
  | { type: 'turnStart'; participantId: string }
  | { type: 'hpCrossBelow'; participantId: string; from: number; to: number } // percents
  | { type: 'down' | 'dead'; participantId: string }
  | { type: 'aliveCount'; side: 'ally' | 'enemy'; from: number; to: number };
export function detectEvents(before: PlanFrame, after: PlanFrame): DetectedEvent[];
export function eventMatches(when: PlanEvent, events: DetectedEvent[], after: PlanFrame): boolean;
export function conditionsHold(conds: PlanCondition[], after: PlanFrame): boolean;
// subjects.ts
export const countsForSide: (p: BattleParticipant) => boolean; // !object && !isExtraTurnSlot (reserve is never in `participants`)
export function whoMatches(who: Who, p: BattleParticipant): boolean; // side via originalSide
```
Семантика (з spec): `roundStart` — `after.round > before.round` → `roundEnd(before.round)` + `roundStart(after.round)` (для кожного пропущеного раунду теж); `turnStart` — `(round,turnIndex)` змінились і `after.participants[turnIndex].basicInfo.id`; `hpCrossBelow` — лише учасники, що є в обох кадрах, `hpRatio*100`; `down` — `isUp(before) && isDown(after)`; `dead` — `status !== DEAD → === DEAD`; `aliveCount` — кількість `countsForSide && isUp` по `originalSide`. `eventMatches`: `hpCrossBelow` — `from > percent && to <= percent` і `whoMatches`; `aliveAtMost` — `from > count && to <= count`. Умови: `roundAtLeast` — `after.round >= n`; `hpBelow`/`hpAbove` по `who` (`any`/side: «хоч один», `all: true` — «усі»; порожня множина → `false`); `alive` — учасник є і `isUp`.

- [ ] **Step 1:** Тести `events.test.ts` (по фабриці учасника з наявних тестів, напр. `grep -rl "makeParticipant\|participantFactory" lib/utils/battle/**/__tests__ | head -1`): кожна подія на переході і **не** спрацьовує без переходу (HP 40 % → 30 % при порозі 50 не дає `hpCrossBelow`); зачарований ворог (side ally, `originalSide` enemy) рахується у ворогах; об'єкт і extra-turn slot не рахуються в `aliveCount`; новий учасник (лише в `after`) не дає `hpCrossBelow`; `advanceTurn` через двох учасників — `turnStart` лише фінального; перехід 2→4 раунду дає `roundStart` 3 і 4.
- [ ] **Step 2:** Тести `conditions.test.ts`: «І» з трьох умов; `all` проти «хоч один»; `alive` для мертвого → false; порожні умови → true.
- [ ] **Step 3:** Реалізація; eslint; commit `feat(battle-plan): event detection and conditions`.

### Task 5: `applyPlanAction` і `evaluatePlan`

**Files:**
- Create: `lib/utils/battle/plan/actions.ts`, `lib/utils/battle/plan/evaluate.ts`, `lib/utils/battle/plan/index.ts`
- Modify: `lib/utils/battle/store/event-mapping.ts` (`dmEvent(..., opts?: { dmOnly?: true })` → `details.dmOnly`; `eventToBattleAction` переносить у `BattleAction.dmOnly`), `types/battle-actions.ts` (`dmOnly?: true`), `messages/{uk,en}/battleLog.json` (`dm.planFired`, `dm.planPending`, `dm.planSkipped`, `dm.planMessage`, `dm.planUnbound`, `victory.planPending`)
- Test: `lib/utils/battle/plan/__tests__/actions.test.ts`, `evaluate.test.ts`

**Interfaces — Produces:**
```ts
export interface PlanCtx { round: number; turnIndex: number; map: BattleMapConfig | null; rules: Ruleset; rng: Rng; seq: number; newId(): string }
export interface PlanSideEffects { audio?: BattleAudioCommand }   // play {trackId} | stop
export interface ApplyOutcome { result: MutationResult; effects: PlanSideEffects; skipped?: TextRef }
export function applyPlanAction(result: MutationResult, action: PlanAction, ctx: PlanCtx): ApplyOutcome;
export function evaluatePlan(
  before: PlanFrame, result: MutationResult, plan: BattlePlan | null | undefined, ctx: PlanCtx
): { result: MutationResult; plan?: BattlePlan; effects: PlanSideEffects };
// plan returned only when state changed; result.scene.plan is NOT set here (pipeline does it)
```
- `applyPlanAction` читає карту як `result.scene?.map !== undefined ? result.scene.map : ctx.map`, пише в `result.scene.map`. `revealReserve` → `revealReserve(…, { strict: false })`, потім `placeAtCells`, якщо є `cells` і карта; `missing.length > 0` → DM-рядок `planSkipped`. Карти немає → дії карти повертають `skipped` (RF5). `terrain`: усе в `skipped` → `skipped` (RF3). `message` → `dmEvent(round, textRef('battleLog.dm.planMessage', { text }), undefined, undefined, undefined, { dmOnly: audience === 'dm' ? true : undefined })`.
- `evaluatePlan`: якщо плану нема або тригерів нема → незмінний `result`. Події рахуються **один раз** від `before` до `result` (дії плану нові події не породжують — без ланцюжків). Для кожного відібраного тригера по порядку: `auto` — дії по черзі, `fired[id]++`, `dmEvent(planFired, { label }, …, { dmOnly: true })`; `ask` — `pending.push({ id: ctx.newId(), triggerId, firedAt: { round, seq } })`, `fired[id]++`, `dmEvent(planPending, { label }, …, { dmOnly: true })`. Пропуски дій — `dmEvent(planSkipped, …, { dmOnly: true })`.

- [ ] **Step 1:** `actions.test.ts`: кожна дія на результаті (weather/motion/background/terrain/reveal з cells/audio → `effects.audio`/message для трьох аудиторій — `dmOnly` лише для `dm`); RF2: `revealReserve` з уже виведеним id — інші виведені, `skipped`; RF3; RF5.
- [ ] **Step 2:** `evaluate.test.ts`: `ask` → pending + `fired: 1` + DM-подія `dmOnly`; повторна мутація з тим самим переходом не спрацьовує без `repeat`, спрацьовує з `repeat`; `enabled: false` не спрацьовує; умова хибна → не спрацьовує й `fired` не росте; без ланцюжків: `auto`-тригер виводить ворога з HP < 50 % при тригері «ворог < 50 %» → другий тригер у цій мутації **не** спрацьовує; два тригери на одну подію — обидва, у порядку списку; незмінний стан → `plan` не повертається.
- [ ] **Step 3:** Реалізація; eslint; `pnpm cycles`; commit `feat(battle-plan): plan engine`.

### Task 6: Крок у пайплайні, утримання перемоги, збереження, відкат, музика

**Files:**
- Modify: `lib/utils/battle/pipeline/run-battle-mutation.ts`, `lib/utils/battle/pipeline/post-mutation.ts` (`withVictory` + новий `withPlanSettled`), `lib/utils/battle/turn/victory.ts`, `lib/server/battles/store/save-battle.ts`, `lib/utils/battle/store/snapshot-state.ts`, `lib/server/battles/mutations/rollback/rollback-mutation.ts`, `lib/server/battles/record-service.ts` (винести `writeBattleAudioCommand`), `lib/server/battles/pipeline-deps.ts` (`planAudio`)
- Test: `lib/utils/battle/pipeline/__tests__/battle-plan-pipeline.test.ts`, `lib/utils/battle/turn/__tests__/victory.test.ts` (доповнити), `lib/server/battles/store/__tests__/` (snapshot), `lib/server/battles/mutations/rollback/__tests__/` (доповнити)

**Interfaces:**
- Consumes: `evaluatePlan`, `PlanCtx` (Task 5).
- Produces:
```ts
// victory.ts
export function checkVictoryConditions(order, reserve, rules, opts?: { hold?: boolean }): VictoryCheckResult;
export const planHolds = (plan: BattlePlan | null | undefined) => (plan?.state.pending.length ?? 0) > 0;
// post-mutation.ts
export function withVictory(scene, result, rules, hold = false): MutationResult;
export function withPlanSettled(plan: BattlePlan | null | undefined, result: MutationResult): MutationResult; // COMPLETED + pending -> scene.plan with pending: []
// run-battle-mutation.ts
interface PipelineDeps { planAudio?(campaignId: string, battleId: string, cmd: BattleAudioCommand): Promise<void> }
// snapshot-state.ts: SnapshotState.scene.planState?: BattlePlan['state']
// record-service.ts
export async function writeBattleAudioCommand(campaignId: string, battleId: string, cmd: BattleAudioCommand): Promise<BattleAudioState>;
```
Порядок у `runGuardedBattleOperationCore` (лише коли `!isDryRun`):
```ts
const planned = isDryRun ? { result: mutated, effects: {} } : evaluatePlan(
  { participants: loaded.participants, round: loaded.scene.round, turnIndex: loaded.scene.turnIndex },
  mutated, loaded.meta.plan,
  { round: mutated.scene?.round ?? loaded.scene.round, turnIndex: …, map: loaded.meta.map,
    rules: loaded.meta.rules, rng: ctx.rng ?? defaultRng, seq: loaded.scene.eventSeq + 1, newId: () => crypto.randomUUID() });
const withPlan = planned.plan ? { ...planned.result, scene: { ...planned.result.scene, plan: planned.plan } } : planned.result;
const currentPlan = withPlan.scene?.plan !== undefined ? withPlan.scene.plan : loaded.meta.plan;
// mutatedMap now reads withPlan.scene.map; withPlacement(…, withPlan, …)
// withVictory(…, …, rules, planHolds(currentPlan)); then withPlanSettled(currentPlan, …) before save
// after saveBattle: if (planned.effects.audio) void deps.planAudio?.(campaignId, battleId, planned.effects.audio).catch(logError)
```
`guardBattleContext`: `checkVictoryConditions(…, { hold: planHolds(loaded.meta.plan) })` — щоб `plan-resolve` (з `allowWhileAwaitingDm`) і reveal працювали в утриманні, а дії гравців — ні. `save-battle.ts`: `...(patch.plan !== undefined && { plan: jsonOrNull(patch.plan) })`. Знімок: `buildSnapshotState(…, mapLayer, before.meta.plan?.state)` → `scene.planState`. Відкат: `planState` першого знімка, коли `ctx.meta.plan` є → `scene.plan = { ...ctx.meta.plan, state: planState ?? EMPTY_PLAN_STATE }` (лише `fired`/`pending` тригерів, що ще існують).

- [ ] **Step 1:** `victory.test.ts`: `hold` + усі вороги мертві без резерву → `awaiting: 'victory'`, `result: null`; без `hold` — як раніше.
- [ ] **Step 2:** `battle-plan-pipeline.test.ts` через `runGuardedBattleOperationCore` з фейковими `deps` (шаблон — `lib/__tests__/d6pool-pipeline.test.ts`): (a) останній ворог помер + `auto` revealReserve на `aliveAtMost enemy 0` → статус `ACTIVE`, нові учасники мають позиції; (b) те саме з `ask` → `ACTIVE`, у дельті `plan.state.pending.length === 1`, наступна мутація гравця → `awaiting_dm`-відмова; (c) `dryRun` → `plan` не змінено, подій плану нема; (d) `complete` з невирішеним pending → збережено `plan.state.pending = []`; (e) `effects.audio` → `deps.planAudio` викликано після `saveBattle` (порядок викликів); (f) RF1: тригер у мутації гравця — відповідь гравцю й публічне Pusher-повідомлення без `plan` і без рядків `dmOnly`, DM-канал має обидва.
- [ ] **Step 3:** Тест знімка/відкату (RF4): знімок містить `planState` «до»; відкат повертає `fired`/`pending`, зберігає тригери, додані після знімка.
- [ ] **Step 4:** Реалізація; винести `writeBattleAudioCommand` (тіло `audioBattleRecord` без rate limit; `audioBattleRecord` викликає його); `pipeline-deps.ts` → `planAudio`.
- [ ] **Step 5:** eslint; commit `feat(battle-plan): evaluate plan in the mutation pipeline`.

### Task 7: Дельта, видимість, клієнт

**Files:**
- Modify: `types/api.ts` (`BattleScene.plan?: BattlePlan | null` — лише ДМ, `BattleScene.planHold?: boolean`, `ClientBattleDelta.plan?: BattlePlan | null`, `ClientBattleDelta.scene.planHold?: boolean`), `lib/utils/battle/pipeline/client-delta.ts` (`plan` arg), `lib/utils/battle/pipeline/battle-response.ts` (`toBattleResponse`: `plan` лише `view.isDM`, `planHold` усім; `redactDeltaForPlayers`: прибрати `plan` → `changed`; `buildPusherMessages`: `hold` для `awaiting`), `lib/utils/battle/view/visibility.ts` (`redactLogForPlayers` відкидає `dmOnly`), `lib/utils/battle/client/apply-delta.ts` (злиття `plan`, `planHold`), `lib/utils/battle/view/derive-scene.ts` (`{ hold: battle.planHold }`), `lib/server/battles/read-service.ts` або місце `readBattleEvents` (переконатися, що сторінка подій для гравця йде через `redactLogForPlayers`)
- Test: `lib/utils/battle/pipeline/__tests__/battle-response.test.ts`, `client-delta.test.ts`, `lib/utils/battle/client/__tests__/apply-delta.test.ts`, `lib/utils/battle/view/__tests__/visibility.test.ts` (доповнити)

- [ ] **Step 1:** Тести: публічна дельта без `plan`, `changed: true`, DM-повідомлення є; `toBattleResponse` для гравця без `plan`, з `planHold`; `redactLogForPlayers` відкидає `dmOnly`, лишає звичайні DM-події; `applyBattleDelta` зливає `plan` і `planHold`; `deriveScene` з `planHold` і всіма мертвими ворогами → `awaiting: 'victory'`.
- [ ] **Step 2:** Реалізація. `planHold` у дельті — коли змінився (`planHolds(before) !== planHolds(after)`).
- [ ] **Step 3:** Перевірити, що клієнт ДМ підписаний на `private-battle-dm-<id>` завжди (`lib/hooks/battle/usePusherBattleSync.ts`); якщо лише для wfrp — підписувати ДМ завжди.
- [ ] **Step 4:** Тест рівня `d6pool` у `lib/__tests__/d6pool-battle.test.ts`: тригери `hpCrossBelow 50` і `down` на d6pool-учаснику спрацьовують без 5e-полів.
- [ ] **Step 5:** eslint; commit `feat(battle-plan): DM-only plan delta and log`.

**Кінець частини 2:** `pnpm test:run` один раз + `pnpm cycles` + `pnpm exec tsc --noEmit -p .`.

---

## Частина 3. Мутації й клієнтський шар

### Task 8: `plan-update`, `plan-resolve`, прив'язка слотів на старті

**Files:**
- Create: `lib/server/battles/mutations/plan/plan-update-mutation.ts`, `lib/server/battles/mutations/plan/plan-resolve-mutation.ts`, `lib/utils/battle/plan/validate.ts`, `lib/utils/battle/plan/bind.ts`, `app/api/campaigns/[id]/battles/[battleId]/plan/route.ts`, `app/api/campaigns/[id]/battles/[battleId]/plan-resolve/route.ts`
- Modify: `lib/server/battles/operations.ts` (рядки `plan-update`, `plan-resolve`), `lib/server/battles/mutations/start/start-mutation.ts` (`bindPlanRefs`), `lib/utils/api/rate-limit.ts` (`BATTLE_RATE_LIMITS.plan` — як `mapWeather`), `lib/constants/api-errors.ts` (`BATTLE_PLAN_INVALID_REF`, `BATTLE_PLAN_ITEM_NOT_FOUND` + тексти в `messages/*/errors.json`)
- Test: `lib/utils/battle/plan/__tests__/validate.test.ts`, `bind.test.ts`, `lib/server/battles/mutations/plan/__tests__/plan-update.test.ts`, `plan-resolve.test.ts`

**Interfaces — Produces:**
```ts
// validate.ts
export type PlanRoster = { refs: Set<string>; reserve: Set<string> }; // ACTIVE: runtime ids; PREPARED: slot refs
export function rosterOf(status: BattleStatus, scene: { participants; pending; setup }): PlanRoster;
export function planRefIssues(triggers: PlanTrigger[], roster: PlanRoster): { path: (string|number)[]; ref: string }[];
export function prunePlanState(state: BattlePlan['state'], triggers: PlanTrigger[]): BattlePlan['state'];
// bind.ts
export const slotRef = (sourceId: string, instance: number) => `slot:${sourceId}:${instance}`;
export function bindPlanRefs(plan: BattlePlan, participants: BattleParticipant[]): { plan: BattlePlan; unbound: string[] }; // unbound trigger ids -> enabled:false
// mutations
export function createPlanUpdateMutation(campaignId: string): (ctx, body: PlanUpdateBody) => Promise<MutationResult>;
export function planResolveMutation(ctx, body: PlanResolveBody): MutationResult;
```
Реєстр:
```ts
'plan-update': operation({ access: DM, requireStatus: [BattleStatus.PREPARED, BattleStatus.ACTIVE],
  allowWhileAwaitingDm: true, allowWhileCritPending: true, rateLimitScope: 'plan',
  load: async ({ id }) => ({ schema: planUpdateBodySchema, mutate: createPlanUpdateMutation(id) }) }),
'plan-resolve': operation({ access: DM, allowWhileAwaitingDm: true,
  load: async () => ({ schema: planResolveBodySchema, mutate: planResolveMutation }) }),
```
Маршрут `plan/route.ts` — `PUT` → `runBattleMutation(req, { params, operation: 'plan-update' })`; `plan-resolve/route.ts` — `POST` (`runBattleMutation` не залежить від методу — так само працює `PATCH participants/[pid]`).

- `plan-update`: `planRefIssues` → 400 `BATTLE_PLAN_INVALID_REF` з `issues`; `revealReserve.participantIds` мусять бути в `roster.reserve`; `data:`-фон → `resolveMapBackgroundForPersistence` → URL; `plan = { triggers, state: prunePlanState(old.state ?? EMPTY_PLAN_STATE, triggers) }` → `scene.plan`, `events: []`. Порожній список тригерів → `scene.plan = null`.
- `plan-resolve`: item не знайдено → 404 `BATTLE_PLAN_ITEM_NOT_FOUND`; `apply` → індекси дій тригера (`'all'` — усі, `'none'` — жодної, `number[]` — вибрані); кожна через `applyPlanAction` (повторна перевірка — RF2/RF3: пропуск з DM-рядком), item видаляється з `pending`, одна DM-подія `dmOnly` «План: застосовано/пропущено {label}». Тригер видалено між спрацюванням і рішенням → item видаляється без дій. Перевірка перемоги далі — звичайна (`withVictory` з `hold` за новим станом).
- `start`: після `build(...)` — `bindPlanRefs(meta.plan, [...order, ...reserve])` → `scene.plan` (якщо план є) + DM-рядок `planUnbound` для відключених.

- [ ] **Step 1:** Тести `validate`/`bind`: ref невідомий → issue з `path`; reserve-id не в резерві → issue; `prunePlanState` прибирає `fired`/`pending` видалених тригерів; `bindPlanRefs` — `slot:unit1:2` → id другого екземпляра; герой `slot:char1:0`; відсутній слот → тригер `enabled: false`, id у `unbound`.
- [ ] **Step 2:** Тести мутацій: update у `PREPARED` зі слот-посиланнями; update у `ACTIVE` з runtime-id; `data:`-фон → URL (замокати `resolveMapBackgroundForPersistence`); `completed` → `wrong_status`; resolve `'all'`/`'none'`/`[1]`; resolve з виведеним учасником → пропуск + рядок, без помилки; resolve в `awaiting_dm` останнього пункту без підкріплень → бій `COMPLETED` (через пайплайн-тест або `withVictory`).
- [ ] **Step 3:** Реалізація; eslint; commit `feat(battle-plan): plan-update and plan-resolve mutations`.

### Task 9: `battleOps`, хуки

**Files:**
- Modify: `lib/api/battle-ops.ts` (`planUpdate`, `planResolve`), `lib/hooks/battles/useBattles.ts` (`useUpdateBattlePlan`, `useResolvePlanItem` через `makeBattleHook`), `lib/hooks/battles/index.ts`, екземпляри `BattleSceneActions` (`grep -rn "reveal:" lib/hooks/battle` — додати `planUpdate`, `planResolve` поруч)
- Create: `lib/hooks/battles/plan/useBattlePlan.ts`, `lib/hooks/battles/plan/usePlanDraft.ts`, `lib/hooks/battles/plan/index.ts`
- Test: `lib/hooks/battles/plan/__tests__/usePlanDraft.test.ts` (`// @vitest-environment happy-dom`)

**Interfaces — Produces:**
```ts
planUpdate: op<{ triggers: PlanTriggerInput[] }>({ path: '/plan', method: 'PUT' }),
planResolve: op<{ itemId: string; apply: 'all' | 'none' | number[] }>({ path: '/plan-resolve' }),
// useBattlePlan(campaignId, battleId): { plan: BattlePlan | null; pending: PendingPlanItem[]; save: { mutate(triggers), isPending, error }; resolve: { mutate(body), isPending } }
// reads plan from the battle scene cache (battleKeys.scene via useBattle), no new query
// usePlanDraft(initial: PlanTrigger[]): { triggers; set: { add(kind); update(id, patch); remove(id); move(id, dir) }; dirty: boolean; reset() }
```
- [ ] **Step 1:** Тест `usePlanDraft`: `add` → тригер з `mode: 'ask'`, `repeat: false`, `enabled: true`, одна дія за замовчуванням; `update`/`remove`/`move`; `dirty` після змін і `false` після `reset`.
- [ ] **Step 2:** Реалізація; eslint; commit `feat(battle-plan): client ops and hooks`.

**Кінець частини 3:** `pnpm test:run` один раз + `pnpm exec tsc --noEmit -p .`.

---

## Частина 4. UI, i18n, онбординг, документація

### Task 10: i18n і резюме тригера

**Files:**
- Create: `messages/uk/battlePlan.json`, `messages/en/battlePlan.json`, `lib/utils/battle/plan/describe.ts`
- Modify: `lib/i18n/core-namespaces.ts` (`'battlePlan'`)
- Test: `lib/utils/battle/plan/__tests__/describe.test.ts`

**Interfaces — Produces:**
```ts
export function describeTrigger(t: PlanTrigger, names: (ref: string) => string): { when: TextRef; actions: TextRef[]; mode: TextRef };
// keys battlePlan.when.*, battlePlan.action.*, battlePlan.mode.*; React side renders with t()
```
Ключі (обидві мови): `title`, `empty`, `add`, `enabled`, `mode.auto/ask`, `repeat`, `firedTimes`, `when.{roundStart,roundEnd,turnStart,hpCrossBelow,down,dead,aliveAtMost}`, `who.{any,ally,enemy,participant}`, `cond.{roundAtLeast,hpBelow,hpAbove,alive,all}`, `action.{revealReserve,background,motion,weather,terrain,audio,message}`, `audience.{dm,players,all}`, `cells.pick/clear/count`, `addToReserve`, `pending.{title,apply,skip,later,reason}`, `saveFirst` (новий бій ще не збережено), `errors.invalidRef`. Тексти укр — природні («Раунд 3, початок», «спитати», «авто»).
- [ ] **Step 1:** Тест `describeTrigger`: «Раунд 3, початок → з резерву: 2 гобліни; дощ · спитати» дає очікувані ключі й параметри; тест паритету ключів uk/en (якщо є загальний тест паритету — перевірити, що він підхоплює новий ns).
- [ ] **Step 2:** Реалізація; commit `feat(battle-plan): i18n and trigger summary`.

### Task 11: Редактор плану (`BattlePlanEditor`, форма тригера, вибір клітинок)

**Files:**
- Create: `components/battle/plan/BattlePlanEditor.tsx`, `PlanTriggerCard.tsx`, `PlanTriggerForm.tsx`, `PlanWhenField.tsx`, `PlanConditionsField.tsx`, `PlanActionsField.tsx`, `actions/{RevealReserveAction,BackgroundAction,MotionAction,WeatherAction,TerrainAction,AudioAction,MessageAction}.tsx`
- Modify: `components/battle/setup/form/battle-form-tabs.ts` (`plan`), `components/battle/setup/form/BattleSetupForm.tsx` (вкладка «План бою» лише при `battleId`; без нього — `saveFirst`), `components/battle/dm/DmQuickActionsPanel.tsx` (`PanelSection` «План» з редактором у діалозі/шторці + бейдж кількості `pending`), `components/battle/map/panels/MapTerrainToolbar.tsx` / `components/battle/setup/map/shared/MapCellToolsSection.tsx` (режим «вибір клітинок для плану»: повертає `string[]`, вибране — пунктир)
- Test: `components/battle/plan/__tests__/BattlePlanEditor.test.tsx`, `PlanTriggerForm.test.tsx` (happy-dom)

Перевикористати: `SelectField`, `HudTab`, `PanelSection`, контроли руху/погоди з панелей карти (`grep -rn "MapMotion\|MapWeather" components/battle/map/panels`), вибір треку з `music`/`soundboard` бібліотеки (`grep -rn "TrackPicker\|useAudioLibrary" components lib/hooks`), вибір фону — бібліотека карт (`components/battle/setup/map`) + завантаження файлу (data: URL уходить у `plan-update`, сервер вантажить). «Додати в резерв»: у бою — `dialogs.addParticipant` з `reserved: true`; у налаштуваннях — перехід на вкладку учасників (резерв там уже є, `SetupParticipantRow`). Список учасників для «хто»/резерву: `PREPARED` — слоти з `setup` (`slotRef`, розгорнуті за `quantity`/`reserved`), `ACTIVE` — `initiativeOrder` + `pendingSummons` (резерв).
- Компоненти лише викликають `useBattlePlan`/`usePlanDraft` і рендерять; жодних `fetch`/`@/lib/api`.
- [ ] **Step 1:** Тести: порожній план → `empty` + «Додати»; додати тригер → картка з резюме; перемикач авто/спитати змінює `mode`; «Зберегти» викликає `save.mutate` з тригерами; форма: зміна типу події скидає поля події; для `hpCrossBelow` поле `percent` 1..99; ліміт 10 дій ховає «Додати дію»; помилка `invalidRef` з `issues` підсвічує поле.
- [ ] **Step 2:** Реалізація (мобільна ширина: форма в повноекранній шторці; desktop — діалог); eslint; commit `feat(battle-plan): plan editor`.

### Task 12: Картка «Очікує», гравці, онбординг, документація

**Files:**
- Create: `components/battle/plan/PlanPendingCard.tsx`, `lib/hooks/battles/plan/usePlanPendingQueue.ts` (черга + «Пізніше» — локальний стан згортання), довідка в `lib/onboarding/help/dm.ts` (+ `messages/*/help.json`)
- Modify: `components/battle/scene/BattleScreen.tsx` (`{isDM && <PlanPendingCard />}` через `dynamic`, як `DmRevivePrompt`), `components/battle/dm/dialogs/AwaitingDmDialog.tsx` (рядок «є невирішені пункти плану» при `planHold`), тост гравцям для `planMessage` з `audience` `players`/`all` (подивитися `components/notifications/NotificationsHost.tsx`, тригер — новий запис логу з ключем `battleLog.dm.planMessage`), `lib/onboarding/whats-new.ts` (`{ id: '2026-11-28-battle-plan', date: '2026-11-28', audience: 'dm' }`) + `whatsNew.<id>` у `messages/{uk,en}/whatsNew.json`, `docs/architecture/battle.md` (розділ «План бою»: модель, місце в пайплайні, `dmOnly`, `planHold`, слот-посилання, відкат), `docs/STATUS.md`
- Test: `components/battle/plan/__tests__/PlanPendingCard.test.tsx`

- [ ] **Step 1:** Тести: картка показує назву й дії з галочками (усі увімкнені); «Застосувати» з однією знятою → `resolve.mutate({ itemId, apply: [0, 2] })`; «Пропустити» → `'none'`; «Пізніше» згортає; два pending — показується перший, після рішення — другий.
- [ ] **Step 2:** Реалізація; eslint; commit `feat(battle-plan): pending card, whats-new, help, docs`.

**Кінець частини 4 (і гілки):**
- [ ] `pnpm test:run` один раз; `pnpm cycles`; `pnpm exec tsc --noEmit -p .`; `pnpm lint:dirs --changed main`.
- [ ] `/simplify` на дифі гілки (1–2 агенти); повторний `pnpm test:changed main` після правок.
- [ ] Фінальне Opus-рев'ю гілки; виправлення.
- [ ] Оновити `docs/architecture/battle.md` і `docs/STATUS.md` за підсумком (якщо `/simplify` щось змінив).
- [ ] **Live-перевірка на стейджі** (preview-деплой гілки; міграція на preview не застосовується автоматично — перевірити, чи preview дивиться в БД з колонкою `plan`, інакше прогнати на prodcopy-копії / локальному `next start` проти копії і сказати про це явно). Сценарій зі spec, ДМ `viksam8000@gmail.com`, гравець `aspizhav@gmail.com` (окреме вікно): (1) у налаштуваннях бою — 3 тригери: «Раунд 3, початок → з резерву 2 істоти» `auto`; «бос < 50 % → дощ + небезпечні клітинки» `ask`; «на стороні ворогів ≤ 0 живих → повідомлення всім» `auto`; (2) старт, проходження до раунду 3 — підкріплення з'явились і розставлені, гравець бачить їх, але не бачить рядка «План: …»; (3) удар по босу — у ДМ картка «Очікує», застосувати частково; гравець бачить дощ; (4) відкат — `fired` повертається; (5) добити ворогів — повідомлення в лозі й тост у гравця; бій завершується. Перевірки — через текст/JS сторінки, не скриншоти; висновок у таблицю прогресу.
- [ ] Зупинитися на рев'ю власника (merge/push — лише за «так»).

---

## Self-review

- **Покриття spec:** модель/ліміти — T3; події/умови/сторони/`turnStart` — T4; `auto`/`ask`/`repeat`/без ланцюжків/дії — T5; місце в пайплайні, `dryRun`, `awaiting_dm`, очищення після завершення, знімки, музика — T6; дельта лише ДМ, лог «План: …» — T5/T7; `plan-update`/`plan-resolve` + повторна перевірка — T8; клієнт — T9; редактор, вибір клітинок, «додати в резерв», картка, гравці, i18n, whats-new, довідка, docs — T10–T12; d6pool — T7; наявні тести мутацій — T1–T2; live — кінець частини 4.
- **Типи:** `PlanFrame`, `PlanCtx`, `evaluatePlan`, `applyPlanAction`, `planHolds`, `withPlanSettled`, `bindPlanRefs`, `slotRef`, `planRefIssues`, `prunePlanState`, `writeBattleAudioCommand` — однакові в усіх задачах.
- **Review Focus:** RF1 — T6 Step 2(f); RF2 — T5 Step 1, T8 Step 2; RF3 — T5 Step 1, T8 Step 2; RF4 — T6 Step 3; RF5 — T5 Step 1.
