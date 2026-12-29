# Симулятор і пресети (6б) та фінал епіку: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Кроки з прапорцями (`- [ ]`).
> **Відступи від типового процесу (рішення власника):** виконавці Sonnet; рев'ю після задач НЕМАЄ; одне рев'ю Opus наприкінці; тести пишемо в задачах, а запускаємо **один раз** у задачі 9. Виняток: замір у задачі 1.

**Goal:** ДМ бере готовий набір правил і бачить у 200 + 200 боях, що змінить чернетка.

**Architecture:** Сервер один раз читає рядки й віддає учасників, зібраних за збереженими правилами й за чернеткою. Воркер у браузері грає бої справжніми діями рушія, відділеними від Prisma. Пресет — чиста функція «правила → правила», результат лягає в чернетку форми або в нову кампанію.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, TanStack Query, Web Worker, Vitest, next-intl. Нових залежностей немає.

**Spec:** [2026-12-29-rules-simulator-presets-stage6b-design.md](../specs/2026-12-29-rules-simulator-presets-stage6b-design.md), схвалено з усіма рекомендаціями.

## Global Constraints

- Папка `/Users/silentfox/Work/dnd-tracker-rules-6b`, гілка `feat/rules-simulator`. Основну папку й `dnd-tracker-rule-book` не чіпати. Не пушити. У main лише за «так» власника.
- Міграцій бази немає. Симулятор нічого не пише в базу.
- 200 боїв на бік; до 8 героїв; до 20 ворогів; 50 раундів на бій; 60 секунд на прогін.
- Ядро не називає систем: жодних `'dnd5e'`, `'homm'`, `'wfrp'`. Чи підходить пресет, вирішує здатність системи.
- Компоненти не кличуть `fetch` і `@/lib/api/*`: лише хуки.
- `lib/utils` не імпортує `lib/server`.
- Тексти uk і en; нові простори `rulesSimulator` і `rulePresets`, ліниві. Коментарі в коді англійською, мінімум.
- Код симулятора вантажиться лише після натиску: маршрут `dm/rules` уже перевищує ліміт JS.
- Коміт лише своїх шляхів. Ratchets не зростають без причини.

## Review Focus

1. Герой із порожнім списком атак і без заклять → бій дограє, а не зависає (тест у задачі 2).
2. Чернетка з оплатою копіями, коли герой нічого не готував → герой чаклує підготовленим автоматично (задача 3).
3. ДМ закрив вікно або пішов зі сторінки посеред прогону → воркер зупинено, пізня відповідь нічого не малює (задача 4).
4. Пресет, застосований двічі або після іншого пресета → без дублів, правила ДМ на місці (задача 5).
5. У ДМ уже 30 механік або 8 шкал → пресет відмовляє з причиною, а не губить записи (задача 5).

## Файли

| Файл | Відповідає за |
|---|---|
| `lib/utils/battle/turn/start/open-battle.ts` | відкриття бою: вступ, ініціатива, перший хід |
| `lib/utils/battle/simulation/types.ts` | типи пакета, бою, звіту |
| `lib/utils/battle/simulation/tactics.ts` | що робить учасник у свій хід |
| `lib/utils/battle/simulation/summary.ts` | зведення й вердикт |
| `lib/workers/battle-sim/{table,runner}.ts`, `lib/workers/battle-sim.worker.ts`, `lib/workers/battle-sim-client.ts` | стіл, прогін, воркер, його клієнт |
| `lib/server/campaigns/rules-simulation/{pack,roster}.ts` | складання пакета |
| `app/api/campaigns/[id]/rules/simulation/route.ts` | тонкий маршрут |
| `lib/hooks/rules-simulation/`, `components/rules/simulator/` | хук і вікно |
| `lib/utils/rules/presets/{catalog,apply,standard}.ts` | пресети |
| `lib/hooks/rule-presets/`, `components/rules/presets/` | вибір пресета |
| `lib/utils/rules/conflicts/all.ts`, `components/rules/builder/ConflictSummary.tsx` | один список конфліктів |

**Черга:** 1 → 2 → 3 → 4. Задачі 5 → 6 і 7 → 8 можна вести паралельно з 2–4: спільних файлів немає, крім `RulesDashboard.tsx`. Його міняє **лише задача 6** (усі три місця: «Симулятор», «Пресети», конфлікти; компоненти 4 і 7 вона підключає).

**Запуски виконавців:** A = 1+2, B = 3+4, C = 5+6, D = 7+8. Кожен коміт окремий на задачу.

---

### Task 1: Рушій без бази

**Files:**
- Create: `lib/utils/battle/turn/start/open-battle.ts` і `__tests__/open-battle.test.ts` поруч; `lib/__tests__/battle-sim-graph.test.ts`
- Modify: `lib/server/battles/mutations/attack/attack-mutation.ts`, `spell/{spell-mutation,cast-loaders,cast-types,cast-preflight,cast-map}.ts`, `ability-use/ability-use-mutation.ts`, `ability-action/ability-action-mutation.ts`, `bonus-action/bonus-action-mutation.ts`, `check-roll/check-roll-mutation.ts`, `start/start-battle-handler.ts`, `lib/server/battles/operations/operations.ts`, `lib/utils/battle/spell/{terrain-effects,zones/hazard}.ts`, `lib/utils/battle/scene-state.ts`, `lib/__tests__/economy-parity/harness.ts`

**Interfaces — Produces:**
```ts
// open-battle.ts: те, що зараз робить applyStartOfBattleAndSort, без записів журналу
export function openBattle(
    field: BattleParticipant[],
    ctx: { rng: Rng; map: BattleMapConfig | null; rules: Ruleset }
): { order: BattleParticipant[]; opening: LogLine[]; joinTests: JoinTests; firstTurn: LogLine[] };

// залежності дій тепер обов'язкові
export type ParseInput = (rules: Ruleset, kind: 'attackInput' | 'castInput', body: object, serverRolled: boolean) => Promise<SystemSlot | undefined>;
interface AttackMutationDeps { /* + */ parseInput: ParseInput }
interface SpellMutationDeps  { /* + */ parseInput: ParseInput; zoneKey: (base: string) => string }
```

**Рішення:**
- Фабрики `create*Mutation(deps)` лишаються на місці, без типових залежностей. Готові `attackMutation`, `spellMutation` тощо переїжджають у сусідні файли `*-default.ts`, які імпортують базу. `operations.ts`, скрипти й тести беруть їх звідти.
- `JoinTests` — тип, який уже повертає `runJoinTriggers`; окремо його не описувати.
- `zoneIdOf` отримує `zoneKey` параметром. HMAC із `PUSHER_SECRET` живе в `lib/server/battles/spell/zone-key.ts`. **Ключі зон на сервері не змінюються.**
- `scene-state.ts` тягне `hashJson` із `node:crypto`: функцію, що його кличе, винести в окремий файл, щоб `applyScenePatch` був чистий.
- `start-battle-handler.ts` і `harness.ts` кличуть `openBattle`. Порядок звернень до `rng` той самий, інакше записані бої розійдуться.

**Тести:** `openBattle` з фіксованим зерном дає той самий порядок, що й копія в `harness.ts` до зміни (зафіксувати числом); граф статичних імпортів `lib/workers/battle-sim.worker.ts` через `staticGraph` не містить `lib/db`, `lib/server/systems`, `server-only`, `node:*`, `@prisma/client` (крім `import type`). До задачі 2 входом тесту є фабрики дій.

- [ ] Написати тести, перенести код, `pnpm exec tsc --noEmit` раз.
- [ ] **Доказ (виняток із правила про тести):** `pnpm test:run lib/__tests__/economy-parity lib/__tests__/magic-layers-parity lib/__tests__/battle-sim-graph.test.ts`. Очікування: зелено, записані файли без змін. Розбіжність → зупинитись і виправити, записи не перегенеровувати.
- [ ] Коміт `refactor(battle): engine actions free of the database`.

### Task 2: Тактика, стіл, воркер

**Files:**
- Create: `lib/utils/battle/simulation/{types,tactics,summary}.ts`, `lib/workers/battle-sim/{table,runner}.ts`, `lib/workers/battle-sim.worker.ts`, `lib/workers/battle-sim-client.ts`, тести в сусідніх `__tests__/`
- Modify: `scripts/sim/{balance-library,balance-actions,balance-pick}.ts` (беруть тактику зі спільного коду), `eslint.config.mjs`

**Interfaces — Produces:**
```ts
export interface SimSide {
    rules: Ruleset;
    fighters: BattleParticipant[];           // зібрані, підсилені, з аурами; id однакові для обох сторін
    inputs: { attackInput?: SystemSlot; castInput?: SystemSlot };
}
export interface SimPack {
    stored: SimSide;
    draft: SimSide | null;                   // null: чернетка без змін
    spells: Spell[];
    heroes: { id: string; name: string }[];  // id = basicInfo.id
    enemies: { unitId: string; name: string; quantity: number }[];
}
export interface SimBattle {
    won: boolean; finished: boolean; rounds: number;
    heroes: { id: string; down: boolean; damage: number; hpShare: number }[];
}
export interface SideSummary {
    battles: number; unfinished: number; winRate: number; rounds: number; standing: number;
    heroes: { id: string; downRate: number; damage: number; hpShare: number }[];
}
export interface SimReport {
    stored: SideSummary; draft: SideSummary | null;
    verdict: 'better' | 'worse' | 'same' | 'untouched' | null;
    stopped: 'time' | null;
}
export function chooseMove(view: TacticView, refused: ReadonlySet<MoveKind>): SimMove | null;  // tactics.ts
export function summarize(battles: SimBattle[]): SideSummary;                                 // summary.ts
export function verdictOf(stored: SimBattle[], draft: SimBattle[]): SimReport['verdict'];
export function playBattle(side: SimSide, spells: Spell[], seed: number): Promise<SimBattle>; // table.ts
export function runSimulation(pack: SimPack, opts: { runs: number; seed: number; now: () => number; onProgress(done: number, total: number): void }): Promise<SimReport>;
export function startSimulation(pack: SimPack, seed: number, on: { progress(done: number, total: number): void }): { result: Promise<SimReport>; stop(): void }; // client
```
`TacticView = { actor; order; round; rules; spells: ReadonlyMap<string, Spell> }`; `MoveKind = 'check' | 'bonus' | 'ability' | 'spell' | 'attack'`; `SimMove = { kind: MoveKind; body: object }`.

**Рішення:**
- Порядок ходів: перевірки → бонусні вміння → обмежені вміння істоти → закляття шкоди → атака. Повторюємо, доки є чим платити; до 12 кроків на хід; відмовлений вид більше не пробуємо цього ходу.
- **Оплата закляття:** `castResourceOf(rules, actor)?.canCast(actor, castChoice(rules, spell))` і `canPay(actor, costOfSpell(...), rules)`. Наявний `pickSpell` читає лише `spellSlots`; у спільному коді це замінено, інакше мана й здоров'я не працюють. Здоров'ям не платимо, якщо лишиться менше чверті HP.
- Кидки робить рушій: `{ serverRolls: true }` для атаки й заклять. `parseInput` воркера повертає `side.inputs[kind]`. `loadPool` повертає порожній пул: прикликання поза обсягом.
- Рушій кличе `Math.random` і `Date.now` напряму: `table.ts` на час бою ставить їм зерно `mulberry32(seed)` і сталий годинник, а у `finally` повертає.
- Вікна вибору (критичний ефект, реакція) закриваємо найпростішою дозволеною відповіддю; зразок `lib/__tests__/helpers/battle-windows.ts`. Потрібну частину перенести в `table.ts`, хелпер лишити тестам.
- Відмова правил (`BattleRuleError`) = хід не вдався. Будь-яка інша помилка обриває прогін і показується, не ковтається.
- Шкода героя = різниця HP ворогів за його хід.
- Бій `i` обох сторін має зерно `seed + i`. Чергуємо сторони, щоб зупинка за часом давала порівнянні вибірки.
- **Вердикт:** усі бої збіглися поле в поле → `untouched` («бій цих змін не бачить»); інакше критерій двох часток, `|p1 − p2| > 1.96 · sqrt(p(1 − p)(1/n1 + 1/n2))`, `p` спільна; менше → `same`.
- Воркер ставить системи так само, як екран: шукати `components/systems/install.ts`, лише `rules`-частину потрібних систем через `import()`. UI систем у воркер не потрапляє.
- ESLint: імпорт `@/lib/server/battles/mutations/*` дозволено лише `lib/workers/battle-sim/**`; чистоту стереже граф-тест із задачі 1, вхід тепер справжній воркер.

**Тести:** однакове зерно → однаковий `SimBattle`; бої дограють у правилах кожної зареєстрованої бази та `d6pool` (учасники з `economy-parity/kit.ts`, `wfrp.ts`); `untouched` для однакових сторін; `same` для 100/200 проти 110/200, `worse` для 150/200 проти 110/200; 3 дії без підсилення ворогів скорочують бій; мана, здоров'я й копії зменшуються після касту; учасник без атак і заклять передає хід; обмеження 50 раундів → `finished: false`; годинник за межею → `stopped: 'time'` зі зведенням зіграного; `Math.random` після бою той самий.

- [ ] Тести, код, перевести `scripts/sim` на спільну тактику, прибрати дублі.
- [ ] Замір у браузері: тимчасова сторінка або консоль на `next dev`, 6 + 6 бійців, 400 боїв. Записати час і розмір чанка у звіт. Понад 60 секунд або понад 500 КБ стиснутого → зупинитись і доповісти.
- [ ] Коміт `feat(rules): battle simulation in a worker`.

### Task 3: Пакет для симулятора

**Files:**
- Create: `lib/server/campaigns/rules-simulation/{pack,roster}.ts`, `app/api/campaigns/[id]/rules/simulation/route.ts`, `lib/schemas/campaign/rules-simulation.ts`, тести поруч
- Modify: `lib/api/rules.ts`, `lib/server/battles/balance/unit-library.ts`, `lib/server/battles/mutations/start/start-fair-scaling.ts` (прийняти вже прочитані рядки істот), `lib/server/campaigns/rules-history/convert/prepare.ts` (винести підготовку копій у спільну функцію)

**Interfaces — Produces:**
```ts
export const simulationRequestSchema = z.strictObject({
    rules: RulesetPatchSchema,
    heroIds: z.array(z.string()).max(8).optional(),
    enemies: z.discriminatedUnion('from', [
        z.strictObject({ from: z.literal('auto') }),
        z.strictObject({ from: z.literal('battle'), battleId: z.string() }),
        z.strictObject({ from: z.literal('list'), units: z.array(z.strictObject({ unitId: z.string(), quantity: z.number().int().min(1).max(20) })).min(1).max(20) }),
    ]),
});
export function buildSimPack(actor: Actor, request: SimulationRequest): Promise<SimPack>;   // pack.ts
export function simulateRules(campaignId: string, request: SimulationRequest): Promise<SimPack>; // lib/api/rules.ts
```

**Рішення:**
- Маршрут за зразком `rules/magic-conversion/route.ts`: `NEED.writeAll` (лише сесія ДМ), `parseBody`, `PRIVATE_NO_STORE_HEADERS`; ліміт 10 запитів на хвилину через `checkRateLimit`.
- Чернетка → `mergedRules(raw, patch).rules`. Порожній патч → `draft: null`.
- Рядки героїв, істот, бібліотеки читаємо **один раз**; збираємо двічі. Бібліотека істот майже мегабайт: другого читання не робити.
- Герой свіжий: `resources` лише з `copies`, після складання `currentHp = maxHp`. Копії за чернеткою, яких немає, готує спільна функція з 3в.
- Далі той самий шлях, що в `buildStartOrder`: `scaleEnemiesForFairBattle` (якщо немає `encounterBudgetOf`), `applyBakedAuras`, `drainedAtStart`. Без мапи й резерву.
- Id: `hero:<characterId>`, `unit:<unitId>:<n>`, однакові для обох сторін.
- `auto` → `pickEnemyRoster` за **збереженими** правилами, склад один для обох сторін. `battle` → лише ворожі істоти підготовленого бою цієї кампанії.
- `inputs` = `systemServerOf(rules).schemas.{attackInput,castInput}?.parse({})`.
- `spells` = усі відомі закляття учасників, повні рядки.
- Немає героїв → 422 `SIMULATION_NO_HEROES`; немає ворогів → 422 `SIMULATION_NO_ENEMIES`; понад 20 разом → 400. Нові ключі в `api-errors.ts` і обох `errors.json`.
- **Розмір відповіді:** межа Vercel 4,5 МБ. Тест із 8 героями та 20 істотами з контенту `srd-5.2` перевіряє, що пакет до 4 МБ. Не вкладається → знизити межу ворогів до найбільшої, що вкладається, і доповісти власнику.

**Тести:** гравець і токен → 403; чужі `heroIds`, `battleId`, `unitId` не читаються; недійсна чернетка → 400; жодного запису (мок `prisma` без `update/create`); мана в чернетці → `draft` має запас мани, `stored` має слоти; герой із витраченими слотами приходить повним; копії підготовлено; бібліотека прочитана раз.

- [ ] Тести, код, коміт `feat(rules): the simulation pack`.

### Task 4: Вікно симулятора

**Files:**
- Create: `lib/hooks/rules-simulation/{index,useRulesSimulation,useSimulationEnemies}.ts`, `components/rules/simulator/{SimulatorDialog,SimulatorResult,HeroRows,EnemyPicker}.tsx`, тести, `messages/{uk,en}/rulesSimulator.json`

**Interfaces:**
- Consumes: `simulateRules`, `startSimulation`.
- Produces: `SimulatorDialog({ campaignId, patch, hasHeroes, open, onOpenChange })`, вантажиться через `next/dynamic`; `useRulesForm` додає `draftPatch(): Promise<RulesetPatch>` (наявний `rulesPatch` за `dirtyKeys`).
```ts
export function useRulesSimulation(campaignId: string): {
    state: { phase: 'idle' | 'loading' | 'running' | 'done' | 'failed'; done: number; total: number; pack?: SimPack; report?: SimReport; error?: string };
    run(patch: RulesetPatch, enemies: SimulationRequest['enemies']): void;
    stop(): void;
};
```

**Рішення:**
- Розкладка зі специфікації. Рядки: «Герої перемагають», «Раундів у бою», «Героїв на ногах»; за героєм «Падає в боях», «Шкоди за бій», «HP наприкінці».
- `same` → «Різниці не видно: 200 боїв її не відрізняють від випадковості». `untouched` → «Бій цих змін не бачить». `null` → один стовпець і «Змін ще немає».
- Незавершені бої показуємо, лише коли вони є.
- «Не враховано: рух, мапа, укриття, лікування, прикликання» видно завжди.
- «Прогнати ще раз» бере нове зерно й **той самий пакет**, якщо чернетка й вороги не змінились: без нового запиту.
- «Зупинити», закриття вікна й розмонтування кличуть `stop()`; номер прогону відсікає пізні відповіді.
- Немає героїв: кнопка доступна, у вікні пояснення й посилання «Створити героя».
- Числа за локаллю (`5,2` / `5.2`). `ResponsiveDialog`; на телефоні рядок героя — картка.

**Тести:** поступ; зупинка; закриття посеред прогону; пізня відповідь; усі вердикти; кампанія без героїв; помилка маршруту з кнопкою повтору; повтор без запиту.

- [ ] Тести, код, коміт `feat(rules): the simulator window`.

### Task 5: Каталог пресетів

**Files:**
- Create: `lib/utils/rules/presets/{catalog,apply,standard}.ts`, тести, `messages/{uk,en}/rulePresets.json`

**Interfaces — Produces:**
```ts
export const RULE_PRESET_IDS = ['threeActions', 'manaThreeActions', 'darkRoad', 'fightingSpirit', 'windsMana'] as const;
export type RulePresetId = (typeof RULE_PRESET_IDS)[number];
export type PresetSections = Pick<Ruleset, 'actionBudgets' | 'magicLayers' | 'scales' | 'customMechanics'>;
export interface RulePreset {
    id: RulePresetId;
    offered(rules: Ruleset): boolean;                       // питає здатності системи
    build(rules: Ruleset, t: PresetText): Partial<PresetSections>;
}
export function offeredPresets(rules: Ruleset): RulePreset[];
export function applyPreset(rules: Ruleset, id: RulePresetId, t: PresetText):
    { ok: true; rules: Ruleset; changed: (keyof PresetSections)[] } | { ok: false; reason: 'tooManyMechanics' | 'tooManyScales' };
export function applyStandard(rules: Ruleset): { rules: Ruleset; changed: (keyof Ruleset)[] };
```

**Вміст:**

| Пресет | `offered` | `build` |
|---|---|---|
| `threeActions` | є `combat.actionUses` | `ACTION_BUDGET_PRESETS` → `threeActions` |
| `manaThreeActions` | `actionUses` і `magic.resource` | `threeActionsBonusMagic`; `switchPayment(…, 'mana')`; `recovery.perRound: 10` |
| `darkRoad` | `actionUses` і `magic.resource` | `payment: 'health'`; заготовки шкал `fatigue` і `psyche` з `appliesTo: 'heroes'`; механіка `battleStart` → втома +1; механіка `kill` з роллю `victimSide` → психіка −1 |
| `fightingSpirit` | `actionUses`, а пресет самої системи не має готової механіки `courage` | готова шкала `courage` з механіками `courage` і `panic`, готова `counterBlow` |
| `windsMana` | є `magic.spellWeight` | `switchPayment(…, 'mana', { weighing })`; `shortfall: 'health'` |

**Рішення:**
- `actionBudgets` і `magicLayers` пресет замінює цілком від типових значень. Не названий розділ → типові значення, щоб після «Мана і три дії» пресет «Темна дорога» не лишив трьох дій.
- `scales` і `customMechanics`: спершу прибрати записи, які додав **будь-який інший пресет** і які ДМ не міняв (порівняння з `build` без імен та описів, бо вони перекладені); тоді додати свої. Свій запис уже є → лише ввімкнути. Id зайнятий записом ДМ → `withFreshId` / `freeScaleId` із заміною id у механіках.
- `applyStandard`: еталон = `parseRules(initialRules(rules.system))`. Замінює всі розділи, крім `system`, `defaultAttacks` і `conditions.custom`. Власні механіки й шкали лишаються вимкненими; готові повертаються як в еталоні.
- `changed` — лише ті розділи, що справді відрізняються (`jsonEqual`).

**Тести:** кожен пресет на кожній базі, де він пропонується, проходить `RulesetSchema` і не дає конфліктів, крім `xpNotScaled`; двічі = раз; A, потім B = B; механіка ДМ не зникає й не вимикається додатковим пресетом; змінений ДМ запис пресета лишається; 30 механік або 8 шкал → відмова; Warhammer бачить лише `windsMana`, HOMM не бачить `fightingSpirit`; `applyStandard` збігається з `data/templates/*/rules.json` кожного офіційного шаблону (крім `demo-5e` і розділу `defaultAttacks`). Розбіжність із шаблоном не правити мовчки: доповісти.

- [ ] Тести, код, коміт `feat(rules): the preset catalogue`.

### Task 6: Пресети й кнопки на екранах

**Files:**
- Create: `lib/hooks/rule-presets/{index,useRulePresets,usePresetDraft}.ts`, `components/rules/presets/{PresetMenu,PresetConfirm,PresetPicker}.tsx`, тести
- Modify: `components/rules/builder/RulesDashboard.tsx`, `components/campaigns/NewCampaignForm.tsx`, `lib/schemas/campaign/campaigns.ts`, `lib/server/campaigns/lifecycle/create-campaign.ts`, `lib/api/campaigns.ts`, `types/campaign/campaigns.ts`

**Interfaces:**
- Consumes: задача 5; `SimulatorDialog` (4); `ConflictSummary` (7).
- Produces: тіло створення кампанії має `rulesPreset?: RulePresetId`.

**Рішення:**
- **Екран правил.** «Пресети ▾»: «Стандарт», потім `offeredPresets`; під назвою один рядок опису. Вибір → `PresetConfirm` зі списком розділів, що зміняться → `form.set` по кожному. Нічого не зберігається. Далі звичайне «Зберегти»; за зміни оплати з героями сам відкриється `ConversionDialog`.
- Незбережені зміни в тих самих розділах: `PresetConfirm` додає «Незбережені зміни в них буде замінено».
- **Нова кампанія.** Розділ «Правила» під `TemplatePicker`: «Стандарт» типово. Система з `TemplateCard.system`, для порожньої з `defaultSystem`; перед показом `preloadSystem`. Зміна шаблону скидає вибір, якщо пресет більше не пропонується. Імпорт із файлу розділу не показує.
- **Сервер.** `rulesOf` рахує правила як зараз, тоді `applyPreset(parseRules(raw), …)` і пише `{ ...raw, ...чотири розділи }`: так зберігається список модулів. Пресет, якого система не пропонує → 400. Назви шкал мовою контенту кампанії (`getTranslator`).
- `baselineFromBundle` і далі рахується з шаблону без пресета: тоді оновлення бачить пресет як правку ДМ.
- Каталог на сторінці створення вантажити ліниво.

**Тести:** пресет у чернетці без запису; скасування; заміна незбереженого; пресет мани з героями → збереження просить підтвердження; створення з пресетом із шаблону й без; 400 для чужого пресета; оновлення із шаблону показує розділи пресета як змінені ДМ; усі кнопки шапки на 390 px не вилазять.

- [ ] Тести, код, коміт `feat(rules): presets on the rules screen and in a new campaign`.

### Task 7: Один список конфліктів

**Files:**
- Create: `lib/utils/rules/conflicts/all.ts`, `lib/hooks/mechanics/useRuleConflicts.ts`, `components/rules/builder/ConflictSummary.tsx`, тести
- Modify: `messages/{uk,en}/rulesBuilder.json`

**Interfaces — Produces:**
```ts
export type RuleConflict =
    | { section: 'customMechanics'; conflict: MechanicConflict }
    | { section: 'scales'; conflict: ScaleConflict }
    | { section: 'magicLayers'; conflict: LayerConflict }
    | { section: 'actionBudgets'; conflict: BudgetConflict };
export function allConflicts(rules: Ruleset, facts: { magic?: MagicConflictFacts; actions?: ActionFacts }): RuleConflict[];
```
`MagicConflictFacts` — другий параметр наявного `magicLayerConflicts`; назвати й експортувати його там.

**Рішення:** рядок «Зверніть увагу: N» розгортається в перелік; текст бере з наявних ключів розділів; кожен пункт веде до свого розділу через `hrefOf`. Нуль → рядка немає. Збереження не блокує. Факти магії й дій беруть наявні запити `magicFacts` і `actionFacts` з тими самими ключами кешу. Показ у розділах лишається.

**Тести:** по конфлікту з кожного розділу; нуль; факти ще не прийшли → решта видно; посилання.

- [ ] Тести, код, коміт `feat(rules): one list of conflicts`.

### Task 8: Журнал називає причину; відпочинок від закляття

**Files:**
- Modify: `lib/utils/abilities/registry/effects/{change-scale,strike-back,free-strike}.ts`, `lib/utils/abilities/engine/core/types.ts`, `lib/utils/battle/attack-phase/strike.ts`, `lib/utils/battle/actions/opportunity-event.ts`, `lib/server/battles/mutations/check-roll/check-strikes.ts`, `lib/server/characters/core/utility-cast/commit.ts`, `messages/{uk,en}/{abilityText,battleLog}.json`, тести поруч

**Рішення:**
- Зміна шкали: «Дорога втомлює — Мая: Втома 2 → 3». Новий ключ `changeScaleBy`; старий лишається для записаних журналів.
- Відсіч і вільний удар: перший рядок запису `struckBy` «{ability}: {name} б'є у відповідь» і `freeStruckBy` «{ability}: {name} б'є, бо ціль відходить». `FreeStrikeRequest.ability` отримує `name` і `label`, як у відсічі.
- Вільний удар пишеться з типом `opportunity`, а не `counterActionType()`: тег каже «атака можливості». Перевірити всіх читачів `isCounterAction` і `isAttackFxAction`, щоб анімація й відкат лишилися.
- Поріг: зміна шкали перетнула `thresholds[].value` → рядок `thresholdOn` «Мая: діє „Втомлений“» або `thresholdOff` «Мая: „Втомлений“ минув». Рахує чиста `crossedThresholds(scale, from, to)`.
- **Прихована шкала:** усі нові рядки несуть `veil`, гравець не бачить ні назви порога, ні механіки. Пара ключів `*Hidden` за зразком `changeScaleHidden`.
- **Відпочинок від закляття:** коли закляття дає відпочинок, у тій самій транзакції кожному герою з `rest.ids` пишеться рядок журналу `short_rest` з `data.spell`. Тоді `lastConversions` бачить відпочинок і не повертає старий запас «точно». Показ рядка: «Короткий відпочинок („Молитва зцілення“)».
- Записані бої паритету зміняться лише текстами. Перезапис записів дозволено **тільки** після порівняння дампів: різниця лише в рядках журналу; показати її у звіті.

**Тести:** назва механіки в усіх трьох рядках; готова механіка перекладається; поріг в обидва боки й через два пороги; прихована шкала для гравця; тип `opportunity`; відпочинок від закляття → повернення оплати дає перерахунок, а не точний запас; герой, який лише чаклував, рядка відпочинку не отримує.

- [ ] Тести, код, коміт `feat(battle): the log names the mechanic and the threshold`.

### Task 9: Документи й перевірка 6б

- [ ] **Документи:** `docs/architecture/{rule-systems,balance,battle}.md`; `docs/STATUS.md`; roadmap; довідка `lib/onboarding/help/areas/rules.ts` + `help.json` (нова стаття про пресети й симулятор, знімки `pnpm help:shots`); `whats-new.ts` + `whatsNew.json`. Коміт `docs(rules): stage 6b`.
- [ ] **Числа пресетів:** прогнати симулятор на кожному пресеті проти «Стандарту», герої 3 і 6 рівня, HOMM, 5e, Warhammer. Перемоги поза 50–90 % → підправити `perRound`, ціни чи пороги. Таблицю показати власнику.
- [ ] **Перевірки один раз, послідовно:** `tsc`, `pnpm cycles`, `pnpm lint:dirs --changed main`, `pnpm test:run`, збірка `VERCEL=1`, `pnpm route-js --check` (порівняти з main: `dm/rules` не зріс понад 5 КБ).
- [ ] `/simplify` одним агентом, потім **одне рев'ю Opus** усієї гілки. Окремо дивитись: чистота воркера, приватність прихованих шкал, відсутність записів у маршруті, `Review Focus`. Виправлення робить Sonnet; повторно запускаються лише зачеплені тести.
- [ ] **Наживо** (`next start`, субагент, свіжа кампанія: локальний Pusher спільний із продом): створення з пресета; пресет мани з героями → таблиця 3в → «Історія» назад; симулятор у 5e, HOMM, Warhammer; зупинка й закриття; без героїв; список конфліктів; журнал; 390 px; en.
- [ ] Зупинитись. Показати власнику таблицю чисел і знахідки. Злиття в main лише за «так», після `feat/interface-editor-redesign` (обидві міняють `RulesDashboard.tsx`).

## Фінал епіку (окрема сесія, після злиття 6б)

- [ ] **Хвости 3в:** код відпочинку зроблено в задачі 8. Наживо: рядок `magic_convert` очима гравця; повернення з «Історії» під час бою → відмова «Спершу завершіть бій»; відпочинок від закляття, потім повернення оплати.
- [ ] Повний `pnpm test:run` на main разом з усім епіком, збірка.
- [ ] Фінальне рев'ю Opus епіку: не диф кожного етапу, а стики. Пресет + обмін + історія + оновлення із шаблону; прихована шкала в кожному виході; старі кампанії й розпочаті бої без нових розділів.
- [ ] Жива перевірка ДМ і гравцем від початку до кінця: кампанія з трьома діями, маною й власною «втомою», книга правил, бій до перемоги. Це умова успіху з дизайну епіку.
- [ ] `git mv` специфікацій і планів епіку (`campaign-rules-constructor`, `campaign-mechanics-stage1`, `opportunity-stage1c`, `rules-history-stage3a`, `magic-layers-stage3b`, `magic-payment-switch-stage3c`, `scales-stage4`, `battle-interface-stage5a`, `world-interface-stage5b`, `rules-share-stage6a`, `rules-simulator-presets-stage6b`, roadmap) у `docs/archive/superpowers/`; виправити посилання. Документи 5а й 5б перед тим звірити з `feat/interface-editor-redesign`: якщо та гілка ще на них спирається, перенести після її злиття.
- [ ] STATUS.md: епік закрито, відкриті хвости одним списком. Прибрати worktree.

## Як план покриває специфікацію

Симулятор 1–4 · пресети 5–6 · конфлікти 7 · журнал 8 · довідка й перевірки 9 · «Стандарт» 5 · тактика зі скриптів 2 · egress 3 · хвости 3в 8 і фінал.
