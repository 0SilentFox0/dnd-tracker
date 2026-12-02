# Покриття здібностей Ч6 (6a + 6b) — маніпуляції кидком d20 і перевірки WFRP. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Правило імплементера:** агент пише тести й запускає **лише** `pnpm test:related <змінені файли>` або один файл `pnpm test:run path/to/file.test.ts` — **ніколи** повний набір; дозволено `pnpm exec eslint --fix <змінені файли>` і там, де сказано, `pnpm systems:index`, `pnpm srd:build`, `pnpm template validate <key>`, `pnpm content:coverage`. **Заборонено** `git stash`, `git reset`, `git checkout`, `git clean`. `tsc` і повні гейти — контролер (Task 11). Рев'ю між задачами немає — одне фінальне Opus-рев'ю. Пачки (одна диспетчеризація Sonnet-імплементера, задачі послідовно): П1 = T1+T2, П2 = T3+T4, П3 = T5+T6, П4 = T7+T8, П5 = T9+T10; T11 — контролер. Зміна типу — імплементер сам проходить `grep`-ом усіх читачів; після кожної задачі код компілюється.

**Goal:** 6a — d20-ефект `rollModifier` (GWF, Savage Attacker, Peerless Aim, Improve Fate) у точках кидка атаки, шкоди, сейву й перевірки з лімітами; 6b — WFRP: `wfrpTestMod` у всіх перевірках, характеристики як стати `modifyStat`, валідатори Grim без «≤ 1 ефект», дані SRD/Grim, вердикти й метрика, документація.

**Architecture:** один збирач — `collectModifiers` отримує загальний запит `{ systemKind, event? }`, що повертає статичні ефекти системного виду разом із власником і здібністю (ліміти); ядро не знає назв `rollModifier`/`wfrpTestMod`. `rollModifier` — **системний ефект d20** (`systems/d20/rules/ability-effects.ts`, як у WFRP), тож ownership/`isEffectInSystem` ховає його у WFRP автоматично. Застосування — чисті функції в `systems/d20/rules/dice/roll-mods.ts`; ядрові точки (шкода зброї, spell-атака) кличуть необов'язкові хуки `combat.attack.*`, d20-внутрішні (атака, сейв, перевірка) — напряму. Витрати лімітів повертаються як `RollModUse[]` і застосовуються ядровим `applyRollUses` до учасників флоу → пишуться звичайним шляхом `runBattleMutation`/`save-battle` (snapshot+hash генерично). WFRP: характеристики — `vocab.abilityStats` з новим прапорцем `dynamic`, читаються в єдиній точці `participantChars`; `wfrpTestBonus` збирає `wfrpTestMod` тим самим `collectModifiers`.

**Tech Stack:** TypeScript strict, Zod 4, Vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-02-ability-coverage-p6-rolls-tests.md` (розділи 6a, 6b; 6c — окрема сесія). Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Глобальні обмеження», «Частина 6», «Фокус рев'ю»). Формат — `docs/superpowers/plans/2026-12-02-ability-coverage-p5-plan.md`.

## Рішення за пунктами перевірки (перевірено в коді)

1. **Умови пасивних здібностей у `collectModifiers`.** Зараз пасивна умова рахується з `event = null` (крім `targetCreatureType`, `collect-modifiers.ts` ~l.290), тож `attackKind`/`weaponTrait` завжди `false` (`eventAttackKind(null)`, `hitTraitsOf(null)` у `registry/conditions.ts`). Рішення: запит `{ systemKind, event? }` передає подію в `evaluateCondition`; d20-точка шкоди будує `{ type: 'hit', actorId, targetId, attackKind: attackKindOf(attack.type), damage: 0, attackTraits: attack.traits }`. Наявні запити `stat`/`damage`/`flag` не змінюються.
2. **Точки кидка.** Шкода: `processAttack` → `hitResult` (`lib/utils/battle/attack/process/run.ts`) **після** `doubleCritDice` і **до** `resolveHit` (у `dice.damageRolls` лише кубики атаки; бонусні кубики/райдери окремо) → новий хук `combat.attack.adjustDamageDice`. Влучання проти AC вирішує система: `resolveD20Attack`/`resolveOffTurn` (`systems/d20/rules/attack/resolve.ts`, після `rider`, до `adjacentCrit`); spell-атака — ядрове `outcome.ts` (~l.160, `attackRoll(...)`) → хук `combat.attack.adjustSpellAttack`. Сейв — `rollSave` (`systems/d20/rules/saves/roll-save.ts`) після `total`; перевірка — `rollCheck`. **Ліміти:** `ResolvedAttack.uses?`, `SaveRollResult.uses?`, `CheckRollResult.uses?`, `DamageDiceAdjust.uses` → `applyRollUses(flow.ps, uses, round)` (`recordUse` для кожного) у `judge()` і `server-attack.ts`; `abilityUsage` живе в `battleData` учасника, тож `runBattleMutation` + `save-battle.ts` зберігають його без нового коду (snapshot/`snapshotHash` пишуться генерично лише при зміні снапшоту).
3. **Ownership d20.** `rollModifier` — не ядрова схема, а системний ефект d20: `systems/d20/rules/ability-effects.ts` (`D20_EFFECT_SCHEMAS`) + `D20_ABILITY_MODULE.effectRows`; `pnpm systems:index` додає його в згенерований `schema/system-effects.ts`; `SYSTEM_EFFECT_OWNERSHIP.kinds.rollModifier = 'd20'` ставиться сам (`system-rows.ts`). Ратчети не ростуть.
4. **WFRP.** (а) Ранг таланту не зберігається окремо: `talentGroups` (`advancement/talent-groups.ts`) **повторює** здібності таланту рангу разів (`talent:<id>#n.*`) → сума ефектів уже ×ранг; поле `perRank` **не вводимо** (Deep Scholar ×3 = три +1 SL). (б) Єдина бойова точка характеристик — `participantChars` (`combat/participant.ts:201`, 39 викликів); листова перевірка поза боєм читає `readCharacteristics(character)` → там же додаємо модифікатори, якщо є `participant`. (в) `vocab.abilityStats` ids — плоскі (`'morale'`), підписи `abilityRegistry.stats.<id>` → крапка неможлива; ids `wfrpWs, wfrpBs, wfrpS, wfrpT, wfrpI, wfrpAg, wfrpDex, wfrpInt, wfrpWp, wfrpFel`. Немодульні стати зараз потрапляють лише в `BAKED_STATS`/`TIMED_STATS` → новий прапорець `dynamic` → `DYNAMIC_STATS`. (г) Тимчасовий `modifyStat maxHp` **ніде не читається** (`maxHp` — baked, не в `TIMED_STATS`); MAXW закриваємо наявними ефектами Ч5: Soul Draw — `maxHpBoost { reduce, fromDamageDealt, amount: {percentOf:'eventDamage', value:50} }`, Vital Siphon — `heal { amount: {percentOf:'eventDamage', value:50}, target:'self' }` (обидва вже працюють у касті, `cast/effects.ts:117`, `state.ts readsEventDamage`).
5. **Валідатори.** Таланти — `validateFeatAbilities` (`scripts/templates/systems/wfrp/validate.ts:215`, `FEAT_STATS`); заклинання — `effectIssues`/`supportKindOf`/`grantIssues` (`spells.ts:150-260`, жорстке `effects.length > 1`).
6. **Дані.** SRD — `scripts/srd/overrides/feats.ts` `FEAT_MECHANICS` (GWF/Savage відсутні → нові записи; Boon-и = `boon`) → `pnpm srd:build`. Grim — `data/templates/grim-d100/{feats,spells}.json` **є джерелом** (генератора немає; P4/P5 правили JSON напряму, тести `scripts/templates/grim-d100/__tests__/p5-grim.test.ts`). Метрика — `pnpm content:coverage --template <key>` (`scripts/content/lib/classify.ts`: реальний ефект = не `note`) + `verdicts.json`.

## Відхилення від спеки (рішення плану)

- `wfrpTestMod` без `perRank` (п.4а). Поле `test` — `text` з Zod-регексом `SKILL_ADVANCE_KEY_RE` (навичка/спец./характеристика/група `magick`), а не select: спеціалізації відкриті (`SPEC_RE`). Підказка з прикладами в i18n.
- `rollModifier.mode.reroll` дозволено лише для `damage|save|check` (refine): перекидання атаки потребує перерахунку криту в `calculateAttackRoll`; даних із ним у Ч6 немає (Lucky поза обсягом).
- Схема `rollModifier` плоска (`mode` — enum + поля режимів), без `toward` (завжди flip). `rollModifier` отримує `rangeFeet?` (Improve Fate 60 фт) і `target` (`self|allAllies|allEnemies`); Improve Fate = **два** ефекти однієї здібності (`allAllies` + `allEnemies`) — спільний ліміт за ключем здібності. Без мапи — «в межах» (як `feetBetween`).
- Порядок на d20: `reroll` → (промах) `missToHit` → (промах) союзницький `addDice` → (влучання/успіх, не `missToHit`, не нат-20) ворожий `addDice`. Нат 1/20 атаки — `locked` (не перевертаються).
- Сейви з лімітованими модами діють лише там, де викликач передає `round` і застосовує `uses`: `outcome.ts`, `zone-fire.ts`, `initial-save.ts`, `concentration.ts`, `save-ends.ts`. Решта (`hit-rider`, `fire-burst`, `mastery`, `cunning-strike`, `grapple`) — без `round` → лімітовані моди пропускаються (записати в STATUS як хвіст). Перевірки: `hide` (DC відомий) — повний; інші — лише безлімітні.
- Характеристики як стати: похідні значення поза боєм (Wounds, Initiative, Move на старті бою з `readCharacteristics(row)`) модифікаторів **не бачать** → Hale Constitution/Quick Feet лишаються PARTIAL з ключем `CM_DERIVED`.
- Ситуативні SK-таланти («Advantage on Perception tests that rely on smell») → `wfrpTestMod` на навичку + вердикт PARTIAL `SK_SITUATIONAL` (рішення власника потрібне — див. звіт).

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`; d20 — лише в `systems/d20`, WFRP — у `systems/wfrp` і `scripts/templates/systems/wfrp`. Ядро звертається до систем лише через `ruleSystemOf(rules)` і згенеровані корені.
- Кожен новий вид ефекту/стату: Zod (лише опційні нові поля) + рядок реєстру (`fields`/`defaults`/`describe`) + i18n `messages/uk` і `messages/en` (`abilityRegistry.effects.<kind>`, `summary.effects.<kind>`, `stats.<id>`) + summary.
- Ефекти читаються лише через `collectModifiers`/`runAbilities`; колонка `abilities` — лише через `lib/utils/abilities/read.ts`.
- Стан бою — лише в пайплайні `runBattleMutation`; відповіді — дельти. Без `rollModifier`/`wfrpTestMod` у даних — результати й **кількість викликів `rng`** ідентичні до Ч6.
- `lib/utils` не імпортує `lib/server`; імпорти `@/…`; цикли — `pnpm cycles` (контролер).
- Коментарі англійською, мінімальні; кирилиця в коді заборонена. Тести — у сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), WFRP-учасник — як у `systems/wfrp/__tests__/canon/target-size.test.ts`.
- Дані — лише в джерелах (`scripts/srd/overrides/feats.ts`, `data/templates/grim-d100/*.json`). Публікація шаблонів — НЕ робиться.

## Review Focus

1. **Без модів — байт-у-байт:** атака/сейв/перевірка/шкода без `rollModifier` споживають рівно стільки ж `rng`, що й до Ч6 (інакше зсуваються серверні кидки й replay `runAttackPhase` для залпу) — тест у Task 3 (лічильник викликів `rng`) і Task 4 (залп на 2 цілі).
2. **Ліміт витрачається лише при зміні результату й зберігається у флоу:** Peerless Aim на влучанні/непереверненому промаху не витрачається; дві атаки в одному ході — друга вже бачить `turn: 1`; Improve Fate з двома ефектами однієї здібності витрачається один раз — тести в Task 3 і Task 4.
3. **Межі композиції:** WFRP-кампанія — `rollModifier` нема в редакторі, збережений у даних `rollModifier` рушій ігнорує (`filterEffectsForSystem`); d20 — нема `wfrpTestMod` і `wfrp*` статів у редакторі — тести в Task 2, 6, 7.
4. **Нат 1/20 і крит:** `missToHit` не діє на fumble; `addDice` не перевертає нат-20/нат-1 атаки; `floor` не робить крит; GWF діє і на подвоєні кубики криту — тест у Task 3/4.
5. **Від'ємні моди характеристик:** Bark Hide −10 Ag при Ag 5 → `value` ≥ 1, бонус перераховано; тривалість спливла → повернення; WFRP-учасник без модів — ті самі цілі перевірок — тест у Task 6.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/abilities/engine/core/{collect-modifiers,usage}.ts` | запит `systemKind`, `RollModUse`, `applyRollUses` |
| `lib/utils/abilities/schema/{ability,passive-limits(new)}.ts`, `registry/effects/{system-row,system-rows}.ts` | ліміти на пасивних системних ефектах |
| `systems/d20/rules/{ability-effects(new),ability-effect-rows(new),ability-install}.ts` | `rollModifier` |
| `systems/d20/rules/dice/roll-mods.ts` (new) | збір і застосування модів |
| `systems/d20/rules/attack/resolve.ts`, `saves/roll-save.ts`, `checks/roll-check.ts`, `actions/run/handlers.ts`, `saves/save-ends.ts`, `index.ts` (хуки) | точки d20 |
| `lib/utils/rules/systems/types-combat.ts`, `lib/utils/battle/saves/types.ts` | типи хуків і результатів |
| `lib/utils/battle/attack/{process/run.ts,server-attack.ts}`, `lib/utils/battle/spell/{cast/outcome.ts,zone-fire.ts}`, `lib/utils/abilities/{engine/core/initial-save.ts,registry/effects/concentration.ts}` | ядрові точки |
| `lib/utils/rules/systems/{meta,vocab}.ts`, `lib/utils/abilities/schema/kinds.ts`, `systems/wfrp/meta.ts` | стати характеристик |
| `components/abilities/fields/{FieldRenderer,StatSelect(new)}.tsx`, `lib/hooks/abilities/useAbilityComposition.ts` | фільтр статів за композицією |
| `systems/wfrp/rules/{ability-effects,ability-effect-rows,trait-kinds}.ts`, `percentile/test-bonus.ts` (new), `characteristics/char-stats.ts` (new), `combat/participant.ts`, `sheet-test/index.ts`, `magic/{cast-test/setup,channel}.ts`, `traits/psych-test.ts`, `combat/resolve-attack/{melee,ranged}.ts` | WFRP |
| `scripts/templates/systems/wfrp/{validate,spells}.ts` | валідатори |
| `scripts/srd/overrides/feats.ts`, `data/templates/grim-d100/{feats,spells}.json`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}` | дані |

---

### Task 1 (П1): Ядро — запит `systemKind`, облік використань, ліміти пасивних

**Files:**
- Modify: `lib/utils/abilities/engine/core/collect-modifiers.ts`, `lib/utils/abilities/engine/core/usage.ts`, `lib/utils/abilities/schema/ability.ts`, `lib/utils/abilities/registry/effects/{system-row,system-rows}.ts`, `messages/{uk,en}/abilities.json` (`validation.passiveLimitsKinds`)
- Create: `lib/utils/abilities/schema/passive-limits.ts`
- Test: `lib/utils/abilities/engine/core/__tests__/collect-system-kind.test.ts`, `lib/utils/abilities/engine/core/__tests__/apply-roll-uses.test.ts`, `lib/utils/abilities/schema/__tests__/passive-limits.test.ts`

**Interfaces (Produces):**
```ts
// collect-modifiers.ts
export type ModifierQuery = /* existing */ | { systemKind: string; event?: AbilityEvent | null };
ModifierEntry += { effect?: AnyEffect; ownerId?: string; ability?: Pick<ResolvedAbility, 'key' | 'limits'> };
// usage.ts
export interface RollModUse { ownerId: string; abilityKey: string; pool?: { key: string; cost: number } }
export function applyRollUses(ps: BattleParticipant[], uses: readonly RollModUse[] | undefined, round: number): BattleParticipant[]; // recordUse per use; same array when empty
// schema/passive-limits.ts
export const PASSIVE_LIMIT_KINDS = new Set<string>(); // filled by system-rows on install
// system-row.ts
SystemEffectRegistryRow += { passiveLimits?: true };
```

**Decisions:**
- `matchesQuery`: `'systemKind' in query` → `effect.kind === query.systemKind`. Цикл пасивних: умова здібності рахується з `query.event`, якщо він переданий (інакше — наявна логіка). Фільтр `isStaticEffect(effect) || isSystemKindQuery` (системний ефект іде через `appliesTo`). `entryOf` для `systemKind`: `flat: 0, percent: 0, effect, ownerId: owner.basicInfo.id, ability: {key, limits}` (для `activeEffects` — `ability` відсутній = без ліміту). Для `systemKind` **без** дедуплікації аур (`push` одразу; `staticEffectStrength` не кличемо).
- Ліміти: `superRefine` — пасивна з `limits` допустима, якщо **усі** `effects` мають `kind` з `PASSIVE_LIMIT_KINDS`; інакше наявне `passiveNoLimits`. `system-rows.ts` на install: `PASSIVE_LIMIT_KINDS.add(r.kind)` для `r.row.passiveLimits`.

- [ ] Тести: пасивний системний ефект (у T1 — фейковий kind у `effects` з `as never`) збирається з `ownerId`/`ability.key`/`limits`; аура `allAllies` власника A видна союзнику B і не видна ворогу; умова `attackKind: melee` зі `event` атаки ближньої — ефект є, з дальньою — нема, без `event` — нема; регресія: `{stat:'attackBonus'}` дає ті самі `flat`/`entries`. `applyRollUses` двічі на той самий ключ → `turn: 2`; порожній список → `toBe` той самий масив. Схема: пасивна `limits` + `modifyStat` → `passiveNoLimits`; пасивна `limits` + лише kind з `PASSIVE_LIMIT_KINDS` → ок.
- [ ] Реалізація + i18n. Commit `feat(abilities): system-kind modifier query, roll-use recording, limited passive kinds`.

### Task 2 (П1): `rollModifier` — d20-ефект, реєстр, i18n

**Files:**
- Create: `systems/d20/rules/ability-effects.ts`, `systems/d20/rules/ability-effect-rows.ts`
- Modify: `systems/d20/rules/ability-install.ts`, згенерований `lib/utils/abilities/schema/system-effects.ts` (через `pnpm systems:index`), `messages/{uk,en}/abilityRegistry.json` (`effects.rollModifier.{label,fields,options}`, `summary.effects.rollModifier.*`), `messages/{uk,en}/abilities.json` (`validation.rollModRerollAttack`)
- Test: `systems/d20/__tests__/rules/roll-modifier-schema.test.ts`

**Interfaces (Produces):**
```ts
// systems/d20/rules/ability-effects.ts
export const ROLL_MOD_ROLLS = ['attack', 'save', 'check', 'damage', 'd20'] as const;
export const ROLL_MOD_MODES = ['reroll', 'keepHigher', 'floor', 'missToHit', 'addDice'] as const;
// flat shape: FieldMeta has no nested-object input
export const RollModifierSchema = z.strictObject({
  kind: z.literal('rollModifier'), roll: z.enum(ROLL_MOD_ROLLS), mode: z.enum(ROLL_MOD_MODES),
  below: z.number().int().min(1).max(19).optional(),      // reroll
  min: z.number().int().min(2).max(20).optional(),        // floor (required for floor)
  maxMiss: z.number().int().min(1).max(20).optional(),    // missToHit
  dice: z.string().regex(/^\d+d\d+$/).optional(),         // addDice (required), always 'flip'
  target: z.enum(['self', 'allAllies', 'allEnemies']).optional(), rangeFeet: z.number().int().min(5).max(300).optional(),
}).superRefine(/* reroll: roll !== 'attack'; keepHigher/floor: roll === 'damage'; missToHit: roll === 'attack'; addDice: roll !== 'damage'; floor needs min; addDice needs dice; fields of other modes absent */);
export const D20_EFFECT_SCHEMAS = [RollModifierSchema] as const;
export type RollModifier = z.infer<typeof RollModifierSchema>;
// ability-effect-rows.ts
export const D20_EFFECT_ROWS: readonly SystemEffectRowInput[]; // rollModifier: static true, passiveLimits true
```

**Decisions:**
- Рядок: `fields` — `roll` (select), `mode` (select), `below`/`min`/`maxMiss`/`dice` з `visibleWhen` за `mode`, `target` (`TARGET_FIELD`), `rangeFeet` (number, optional). Форма плоска (у `FieldMeta` немає вкладених об'єктів): у даних `{ kind:'rollModifier', roll:'damage', mode:'floor', min:3 }`. Поле `toward` не зберігаємо — `addDice` завжди «перевернути».
- `describe`: `summary.effects.rollModifier.<mode>` з параметрами `{ roll, below, min, maxMiss, dice }` + `rangeFeet`.
- `D20_ABILITY_MODULE.effectRows = D20_EFFECT_ROWS`; після створення файлу — `pnpm systems:index`.

- [ ] Тести: валідні — GWF (`damage` + `floor 3`), Savage (`damage` + `keepHigher`), Peerless (`attack` + `missToHit`), Improve Fate (`d20` + `addDice 2d4 flip`, `rangeFeet 60`); невалідні — `reroll` на `attack`, `floor` на `save`, `missToHit` на `damage`, `addDice '2d4+1'`. Ownership: `SYSTEM_EFFECT_OWNERSHIP.kinds.rollModifier === 'd20'`; `isEffectInSystem(rollModifier, wfrpSystem, OWN) === false`, у d20 — `true`; `useAbilityComposition`-логіка (`kinds(passive)`) для WFRP-композиції без `rollModifier`. Пасивна здібність `limits.perTurn:1` + `rollModifier` проходить `AbilitySchema`. Summary рендерить ключ без сирого `summary.`.
- [ ] Реалізація + i18n. Commit `feat(d20): rollModifier effect (reroll, keepHigher, floor, missToHit, addDice)`.

### Task 3 (П2): Застосування модів — чисті функції d20

**Files:**
- Create: `systems/d20/rules/dice/roll-mods.ts`
- Modify: `messages/{uk,en}/battleD20.json` (`rollMods.{floor,keepHigher,reroll,missToHit,addDice}`)
- Test: `systems/d20/__tests__/rules/dice/roll-mods.test.ts`

**Interfaces (Produces):**
```ts
export type RollModRoll = 'attack' | 'save' | 'check' | 'damage';
export interface RollModEntry { effect: RollModifier; ownerId: string; ability?: Pick<ResolvedAbility, 'key' | 'limits'>; label: LogLine }
export interface RollModScope { participants: BattleParticipant[]; holderId: string; roll: RollModRoll; event?: AbilityEvent | null; round?: number; map?: BattleMapConfig | null; rules: Ruleset }
export function rollModsFor(s: RollModScope): RollModEntry[]; // collectModifiers({systemKind:'rollModifier', event}), roll match ('d20' ⊇ attack|save|check), rangeFeet via feetBetween, limited entries dropped when round undefined or !withinLimits
export function applyDamageRollMods(i: { rolls: number[]; slots: number[]; mods: RollModEntry[]; rng: Rng }): { rolls: number[]; rerolled: boolean; uses: RollModUse[]; lines: LogLine[] };
export function applyD20RollMods(i: { roll: Exclude<RollModRoll, 'damage'>; natural: number; total: number; needed: number; locked: boolean; holder: BattleParticipant; mods: RollModEntry[]; rng: Rng }): { natural: number; total: number; success: boolean; forced: boolean; uses: RollModUse[]; lines: LogLine[] };
```

**Decisions:**
- `feetBetween` імпортувати з `@/lib/utils/battle/reaction/offers` (null = у межах). Ліміт: `withinLimits(owner, ability, round)`; один ключ здібності — не більше одного використання на виклик (Set ключів).
- Шкода: `floor` — `max(r, min)` по кожному кубику (без `rng`, без ліміту — `uses` лише якщо є ліміт **і** щось змінилось); `keepHigher` — другий набір `rollDie(slots[i], rng)` для всіх, береться набір з більшою сумою, `uses` лише якщо другий більший; `reroll below` — кубики ≤ below перекидаються один раз. Порядок: reroll → keepHigher → floor.
- d20: `success = total >= needed`. `reroll` (save/check): `natural ≤ (below ?? 20)` і провал → новий `rollDie(20)`, `total += new − old`. Далі за порядком з розділу «Відхилення». `missToHit`: `!locked && !success && needed − total ≤ (maxMiss ?? ∞)` → `success = true, forced = true`. `addDice flip`: сторона = `owner.side === holder.side` ? бонус : штраф; кидок **лише** якщо можна перевернути (`total + max ≥ needed` / `total − max < needed`), застосовується й пише `uses`, лише якщо реально перевертає. `rng` не викликається, коли жоден мод не застосовний.
- Рядки логу — `battleD20.rollMods.*` (`{ who, ability, before, after }`).

- [ ] Тести (кейси спеки): GWF `[1,2,6]` → `[3,3,6]`; Savage: другий набір кращий → береться, `uses` 1; гірший → перший, `uses` 0; Peerless `maxMiss: 4`, AC 15: total 11 → hit+use, 10 → miss без use, 16 → без use, `locked` (fumble) → miss; Improve Fate: союзник провалив сейв на 2 (стаб `rng` → 2d4 = 5) → успіх+use; провалив на 9 → кидка нема (лічильник `rng` 0); ворог успішний на 3 → штраф, перевертає; ворог успішний на 9 → нічого; союзник за 70 фт (мапа) → `rollModsFor` порожній; без мапи — в межах; ліміт вичерпаний → порожній; `round` undefined → лімітовані відкинуті, безлімітний `floor` лишається. Регресія: `mods: []` → ті самі `rolls`/`total`, `rng` не викликано.
- [ ] Реалізація + i18n. Commit `feat(d20): pure roll modifier appliers (damage dice and d20 tests)`.

### Task 4 (П2): Атака й шкода — підключення

**Files:**
- Modify: `lib/utils/rules/systems/types-combat.ts` (`ResolveAttackCtx.round?`, `ResolvedAttack.uses?`, `RuleSystemAttackHooks.adjustDamageDice?`, `adjustSpellAttack?`), `lib/utils/battle/attack/process/run.ts` (`attackCtx`, `judge`, `hitResult`), `lib/utils/battle/attack/server-attack.ts`, `lib/utils/battle/spell/cast/outcome.ts` (~l.160–200), `systems/d20/rules/attack/resolve.ts`, `systems/d20/rules/attack/cunning-strike.ts` (`D20_ATTACK_HOOKS` += `adjustDamageDice`, `adjustSpellAttack`; реалізації — у `systems/d20/rules/dice/roll-mods.ts`)
- Test: `systems/d20/__tests__/rules/attack/roll-mods-attack.test.ts`, `lib/utils/battle/attack/process/__tests__/damage-roll-mods.test.ts`, `lib/utils/battle/spell/cast/__tests__/spell-attack-roll-mods.test.ts`

**Interfaces (Produces):**
```ts
// types-combat.ts
export interface DamageDiceCtx { participants: BattleParticipant[]; attackerId: string; targetId: string; attack: BattleAttack; rolls: number[]; slots: number[]; rng: Rng; round: number; map?: BattleMapConfig | null; rules: Ruleset }
export interface DamageDiceAdjust { rolls: number[]; rerolled: boolean; uses: RollModUse[]; lines: LogLine[] }
export interface SpellAttackAdjustCtx { participants: BattleParticipant[]; casterId: string; targetId: string; natural: number; total: number; ac: number; locked: boolean; rng: Rng; round: number; map?: BattleMapConfig | null; rules: Ruleset }
RuleSystemAttackHooks += { adjustDamageDice?(c: DamageDiceCtx): DamageDiceAdjust; adjustSpellAttack?(c: SpellAttackAdjustCtx): { hit: boolean; total: number; uses: RollModUse[]; lines: LogLine[] } };
```

**Decisions:**
- `resolveD20Attack`: після `rider` — `applyD20RollMods({ roll:'attack', natural: rolled.chosenD20 ?? d20, total, needed: targetAC, locked: isCritical || isCriticalFail || guaranteedHit, ... })`; `isHit` = результат; `rolled.totalAttackValue` = новий total; `lines.push(...)`; `uses` у `ResolvedAttack`. Те саме в `resolveOffTurn`. `rollModsFor` подія — `{ type:'attack', phase:'before', actorId, targetId, attackKind }`.
- `run.ts`: `attackCtx` передає `round: flow.ctx.round`; `judge` → `flow.ps = applyRollUses(flow.ps, r.uses, flow.ctx.round)`. `server-attack.ts` — так само.
- `hitResult`: після `doubleCritDice` — `const adj = ruleSystemOf(rules).combat.attack?.adjustDamageDice?.({...})`; `dice.damageRolls = adj.rolls`; `adj.rerolled` → `dice.damageFrom = 0` (усі кубики стали серверними); `flow.messages.push(...adj.lines)`; `applyRollUses`. d20-реалізація: `rollModsFor({ roll:'damage', event: hitEvent })` + `applyDamageRollMods`, `slots` = `dice.slots`.
- `outcome.ts` spell-атака: після `attackRoll(...)` — `adjustSpellAttack` (якщо є) перевизначає `rolledHit`/`total` (лише `missToHit`/`addDice`; `locked` = `natural`-крит або `fumble`); `uses` → `flow.ps`; шкода заклинань хук **не** кличе.

- [ ] Тести: GWF-власник, атака дворучною ближньою з `damageRolls [1,2]` → у розбивці шкода з `[3,3]`; та ж атака дальньою/одноручною → без змін; Savage: дві атаки в одному ході (`processAttack` двічі з оновленими учасниками) → друга без ефекту; після `resetUsage(turn)` — знову діє; Peerless через `processAttack`: total 11 vs AC 15 → `success: true`, у `attackerUpdated.battleData.abilityUsage` `turn: 1`; fumble → промах, ліміт цілий; крит + GWF → подвоєні кубики теж ≥ 3; spell-атака промах → Peerless перевертає; Review Focus 1: `runAttackPhase` залп на 2 цілі без модів — ті самі `allBattleActions`, що до змін (знімок на фіксованому seed); WFRP-учасник зі збереженим `rollModifier` — атака WFRP не змінюється.
- [ ] Реалізація. Commit `feat(battle): roll modifiers at attack hit and weapon damage dice`.

### Task 5 (П3): Сейви й перевірки — підключення

**Files:**
- Modify: `lib/utils/battle/saves/types.ts` (`SaveRollInput.round?/map?`, `SaveRollResult.uses?/rollModLines?`, `CheckRollInput.round?/needed?/map?`, `CheckRollResult.uses?/rollModLines?`), `systems/d20/rules/saves/{roll-save,save-ends}.ts`, `systems/d20/rules/checks/roll-check.ts`, `systems/d20/rules/actions/run/handlers.ts` (`hide`), `lib/utils/battle/spell/cast/outcome.ts` (~l.500), `lib/utils/battle/spell/zone-fire.ts` (~l.135), `lib/utils/abilities/engine/core/initial-save.ts`, `lib/utils/abilities/registry/effects/concentration.ts`
- Test: `systems/d20/__tests__/rules/saves/roll-mods-save.test.ts`, `lib/utils/battle/spell/cast/__tests__/improve-fate-save.test.ts`

**Decisions:**
- `rollSave`: після `total` (до `success`), якщо `dc !== undefined` і не `autoFail`: `rollModsFor({ roll:'save', round: input.round, map: input.map })` → `applyD20RollMods({ needed: dc, locked: false })`; `total`/`success` з результату; `uses`, `rollModLines`. `rollCheck`: те саме з `needed` (без `needed` — лише `reroll`, `addDice` пропускається).
- Викликачі: передають `round: flow.ctx.round`, `map: flow.ctx.map`, пушать `rollModLines` у повідомлення, `applyRollUses` одразу після кидка **перед** наступною ціллю (наступний сейв бачить витрачений ліміт). `save-ends.ts` — оновлює учасника, що повертає. `hide`: DC рахується **до** кидка, передається як `needed`.

- [ ] Тести: Improve Fate — каст зі сейвом на 2 союзники (обидва провалюють на 2): перевертається лише перший (perBattle 1), у лозі рядок `rollMods.addDice`, `abilityUsage.battle === 1` у результаті касту; ворог у зоні (`zone-fire`) успішний → штраф перевертає; `hide` з Improve Fate союзника; сейв без DC (`dc` undefined) — модів нема; регресія: `rollSave` без модів — той самий об'єкт результату (без `uses`).
- [ ] Реалізація. Commit `feat(d20): roll modifiers on saves and checks with limit recording`.

### Task 6 (П3): WFRP — характеристики як стати

**Files:**
- Modify: `lib/utils/abilities/editor.ts` (`statsInComposition`), `lib/utils/rules/systems/meta.ts` (`abilityStats.dynamic?: true`), `lib/utils/rules/systems/vocab.ts`, `lib/utils/abilities/schema/kinds.ts` (`DYNAMIC_STATS += moduleStats('dynamic')`), `systems/wfrp/meta.ts`, `systems/wfrp/rules/combat/participant.ts`, `systems/wfrp/rules/sheet-test/index.ts` (`sheetTarget`), `lib/hooks/abilities/useAbilityComposition.ts`, `components/abilities/fields/FieldRenderer.tsx`, `messages/{uk,en}/abilityRegistry.json` (`stats.wfrpWs`…`stats.wfrpFel`)
- Create: `systems/wfrp/rules/characteristics/char-stats.ts`, `components/abilities/fields/StatSelect.tsx`
- Test: `systems/wfrp/__tests__/rules/char-stats.test.ts`, `lib/utils/abilities/__tests__/stats-in-composition.test.ts`

**Interfaces (Produces):**
```ts
// vocab.ts
export function vocabOwner(kind: VocabKind, id: string): string | undefined; // meta.module of the first entry
// char-stats.ts
export const CHAR_STATS: Record<CharacteristicKey, string>; // ws → 'wfrpWs', … fel → 'wfrpFel'
export function withCharMods(c: Characteristics, ps: BattleParticipant[], id: string): Characteristics; // base[key] += statWithModifiers(...) - value(...)
// participant.ts
export const participantChars = (p: BattleParticipant, ps: BattleParticipant[] = [p]): Characteristics;
// useAbilityComposition
stats: string[]; // = statsInComposition(c), all STAT_KEYS when c is null
// lib/utils/abilities/editor.ts
export function statsInComposition(c: Composition): StatKey[]; // STAT_KEYS minus vocab stats whose vocabOwner is outside activeIds(c)
```

**Decisions:**
- `systems/wfrp/meta.ts` `vocab.abilityStats`: 10 записів `{ id, timed: true, dynamic: true }` (не `baked`, не `needsDuration` — таланти пасивні без тривалості).
- `withCharMods`: для кожного ключа `delta = statWithModifiers(ps, id, CHAR_STATS[k], value(c,k)) − value(c,k)`; `base[k] += delta`; `value` уже клемпить ≥ 1, `bonus` перераховується сам. Без модів — повертає **той самий** об'єкт (швидкий шлях: один `collectModifiers` на ключ; якщо всі 0 → `c`).
- Редактор: у `FieldRenderer` спецвипадок `owner === 'modifyStat' && meta.name === 'stat'` → `<StatSelect {...props} />` (за зразком `SpellSchoolField`), який фільтрує `meta.options` через `useAbilityComposition(campaignId).stats`. Побічний ефект (бажаний): `morale` зникає у WFRP-редакторі.

- [ ] Тести (кейси спеки): WFRP S 35 + timed `modifyStat wfrpS +10` 6 раундів → `value` 45, `bonus` 4 (SB +1); після закінчення ефекту — 35/3; талант `modifyStat wfrpS +5` ×3 групи рангу → +15; Bark Hide `wfrpAg −10` при Ag 5 → `value` 1 (Review Focus 5); учасник без модів — `participantChars(p)` `toBe` ідентичний результату `readCharacteristics`. `DYNAMIC_STATS` містить `wfrpWs`, `isBakedStat('wfrpWs') === false`; `vocabOwner('abilityStats','wfrpWs') === 'wfrp'`; `stats` d20-композиції без `wfrpWs`, з `morale` лише при модулі morale; WFRP-композиція з `wfrpWs`, без `morale`.
- [ ] Реалізація + i18n. Commit `feat(wfrp): characteristics as modifyStat stats read through participantChars`.

### Task 7 (П4): WFRP — `wfrpTestMod` і `wfrpTestBonus` у всіх перевірках

**Files:**
- Modify: `systems/wfrp/rules/{ability-effects,ability-effect-rows,trait-kinds}.ts`, `systems/wfrp/rules/sheet-test/index.ts`, `systems/wfrp/rules/magic/cast-test/setup.ts`, `systems/wfrp/rules/magic/channel.ts`, `systems/wfrp/rules/traits/psych-test.ts`, `systems/wfrp/rules/combat/resolve-attack/{melee,ranged}.ts`, `messages/{uk,en}/abilityRegistry.json` (`effects.wfrpTestMod.*` з підказкою прикладів ключа, `summary.effects.wfrpTestMod`)
- Create: `systems/wfrp/rules/percentile/test-bonus.ts`
- Test: `systems/wfrp/__tests__/rules/percentile/test-bonus.test.ts`, `systems/wfrp/__tests__/rules/sheet-test-mod.test.ts`

**Interfaces (Produces):**
```ts
// ability-effects.ts
const WfrpTestModSchema = z.strictObject({
  kind: z.literal('wfrpTestMod'), test: z.string().regex(SKILL_ADVANCE_KEY_RE),
  sl: z.number().int().min(-6).max(6).optional(), advantage: z.enum(['advantage', 'disadvantage']).optional(),
  difficultyStep: z.number().int().min(-3).max(3).optional(),
}).refine((e) => e.sl !== undefined || e.advantage !== undefined || e.difficultyStep !== undefined, { message: 'abilities.validation.testModEmpty' });
// test-bonus.ts
export const WFRP_TEST_GROUPS = { magick: 'magick' } as const;
export interface WfrpTestRef { skill?: string; spec?: string; characteristic: CharacteristicKey; groups?: readonly string[] }
export interface WfrpTestBonus { sl: number; modes: ModeSources; difficultyStep: number }
export const COOL_REF: WfrpTestRef; // { skill: 'cool', characteristic: 'wp' }
export function testKeyMatches(key: string, ref: WfrpTestRef): boolean; // skill | skill:spec | characteristic | group
export function wfrpTestBonus(ps: BattleParticipant[], id: string, ref: WfrpTestRef): WfrpTestBonus; // collectModifiers({ systemKind: 'wfrpTestMod' })
export function difficultyStepSl(base: DifficultyKey, step: number): number; // SL delta of shifting along DIFFICULTY_KEYS, clamped
```

**Decisions:**
- Рядок реєстру: `static: true`, pickable; `WFRP_EFFECT_KINDS` += `'wfrpTestMod'`. Ключ `lore` ловить `lore:*`; `lore:law` не ловить `lore:history`; `wp` ловить Cool (характеристика під навичкою).
- Підключення (сума додається до наявного `slModifier`, режими — до `resolveModeSources`; без `wfrpTestMod` — нуль, ті самі числа):
  - `rollWfrpSheetTest`: ref з тіла (`skill`/`spec` → `skillDef(...).characteristic`; або `characteristic`); `slModifier += b.sl + difficultyStepSl(difficulty, b.difficultyStep)`; `advantage`/`disadvantage` додаються до наявних джерел. `sheetTarget` отримує `c = participant ? withCharMods(c, [participant], id) : c` (Task 6).
  - `castSetup`: ref `{ skill: CAST_SKILL.key, spec: CAST_SKILL.spec, characteristic: 'int', groups: ['magick'] }`, молитва — `{ skill: PRAY_SKILL.key, characteristic: 'fel' }`; `mode` бере `modeOf` з урахуванням `b.modes`.
  - `wfrpChannel`: `{ skill: 'channelling', characteristic: 'wp', groups: ['magick'] }`; `mode` у `resolvePercentileTest`.
  - `selfTest(p, edition, rng, base?, presetRoll?, ref = COOL_REF)`: SL і режим з `wfrpTestBonus([p], id, ref)`.
  - Захист: `melee.ts` — `defenderSlByKind[kind] += b.sl`, `defenderModes[kind]` об'єднати; parry/shield → `{ skill: 'melee', spec: <spec зброї, якщо відома>, characteristic: 'ws' }`, dodge → `{ skill: 'dodge', characteristic: 'ag' }`; `ranged.ts` — dodge.
  - Атака **не** чіпається (лишається `talentSl` з `attackBonus`).

- [ ] Тести (кейси спеки): талант `wfrpTestMod { test:'lore', sl:1 }` → `rollWfrpSheetTest` `lore:theology` з тим самим `presetRoll` дає SL +1 і перевертає провал на межі в успіх; три групи рангу (Deep Scholar) → +3 SL; `advantage` на `cool` → `selfTest` кидає двічі (2 виклики `rng`, `mode: 'advantage'`); `difficultyStep: 1` при `challenging` → як `average` (+2 SL); `difficultyStepSl('veryEasy', 2)` клемп; `magick` діє на каст і channelling, не на Cool; захист dodge +1 SL змінює `netSl`; без ефекту — результати й `rng` ідентичні. d20-композиція: `wfrpTestMod` відсутній у `kinds(passive)`; WFRP: `rollModifier` відсутній.
- [ ] Реалізація + i18n. Commit `feat(wfrp): wfrpTestMod (SL, advantage, difficulty step) in sheet, magic, psychology and defence tests`.

### Task 8 (П4): Валідатори Grim

**Files:**
- Modify: `scripts/templates/systems/wfrp/validate.ts`, `scripts/templates/systems/wfrp/spells.ts`
- Test: `scripts/templates/grim-d100/__tests__/p6-validators.test.ts`

**Decisions:**
- Таланти: `FEAT_STATS` += `CHAR_STATS` (імпорт з `@/systems/wfrp/rules/characteristics/char-stats`); дозволити `kind === 'wfrpTestMod'` (повний `WfrpTestModSchema.safeParse`); текст помилки оновити.
- Заклинання `effectIssues`: замість `effects.length > 1` — **≤ 1 power** (`dealDamage`/`heal` з `spellRoll`); support без ліміту кількості, кожен із `duration`; новий клас **rider** (лише разом із power, без `duration`): `maxHpBoost { reduce: true, fromDamageDealt: true, amount.percentOf === 'eventDamage' }`, `heal { amount.percentOf === 'eventDamage', target: 'self' }`. `supportKindOf` += `'stat'` для `modifyStat` на `CHAR_STATS` або `initiative`; `GRANT_STATS` += `CHAR_STATS`; `grantIssues` += `wfrpTestMod`. `EffectKinds.support` → `supports: SupportEffect[]` (targeting перевіряє, що всі support сумісні з `targeting`).
- `heal` як rider не плутати з power-`heal` (`amount` = `{spellRoll:100}`).

- [ ] Тести (кейси спеки): 1 power + 2 support — ок; 2 power — помилка; Boon `modifyStat wfrpS +10` з `duration` — ок, без `duration` — помилка; Soul Draw `dealDamage` + rider `maxHpBoost` — ок; rider без power — помилка; талант з `wfrpTestMod` — ок, з `wfrpTestMod {test:'Lore Law'}` — помилка; талант `modifyStat wfrpS` — ок; `grantAbility` з `wfrpTestMod` — ок. Регресія: `pnpm template validate grim-d100` на поточних даних — 0 помилок.
- [ ] Реалізація. Commit `feat(templates): grim validators accept test mods, characteristic stats and damage riders`.

### Task 9 (П5): Дані SRD — чотири риси

**Files:**
- Modify: `scripts/srd/overrides/feats.ts`, згенеровані SRD-дані (`pnpm srd:build`), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`srd-5.2.feats`)
- Test: `scripts/srd/__tests__/feats-roll-mods.test.ts`

**Decisions (плоска форма з Task 2):**
- `srd-2024_great-weapon-fighting`: passive, `condition: { type:'all', conditions: [{type:'attackKind', kind:'melee'}, {type:'weaponTrait', traits:['twoHanded','versatile']}] }`, `rollModifier { roll:'damage', mode:'floor', min:3 }` (versatile однією рукою — наближення, записати в STATUS).
- `srd-2024_savage-attacker`: passive, `condition: { type:'not', condition:{type:'attackKind', kind:'magic'} }`, `limits: { perTurn: 1 }`, `rollModifier { roll:'damage', mode:'keepHigher' }`.
- `srd-2024_boon-of-combat-prowess`: `...boon` + passive `limits.perTurn: 1`, `rollModifier { roll:'attack', mode:'missToHit' }`.
- `srd-2024_boon-of-fate`: `...boon` + passive `limits.perBattle: 1`, два ефекти `rollModifier { roll:'d20', mode:'addDice', dice:'2d4', rangeFeet: 60, target: 'allAllies' | 'allEnemies' }`.
- Вердикти: чотири рядки `NONE` → `FULL`, `keys: []` (лише після `pnpm content:coverage --template srd-5.2` показує їх зі структурним ефектом).

- [ ] Тести: кожна риса проходить `AbilitySchema`; `pnpm srd:build` → у JSON ефекти є; `pnpm template validate srd-5.2` — 0 помилок; GWF-здібність на учасникові — `rollModsFor` з подією дворучної атаки дає 1 запис.
- [ ] Реалізація + `pnpm srd:build`. Commit `feat(srd): great weapon fighting, savage attacker, peerless aim, improve fate as roll modifiers`.

### Task 10 (П5): Дані Grim, вердикти, метрика, документація

**Files:**
- Modify: `data/templates/grim-d100/{feats,spells}.json`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}`, `docs/architecture/abilities.md`, `docs/architecture/battle.md`, `docs/STATUS.md`
- Test: `scripts/templates/grim-d100/__tests__/p6-grim.test.ts`

**Decisions:**
- **Таланти SK** (69 у `verdicts.json`: 54 `n` + 15 `note`): кожному, де опис = «+N SL / Advantage на тест X», — passive `wfrpTestMod` (Deep Scholar (X): `{ test:'lore:<x>', sl:1 }`; «Advantage on Cool tests…» → `{ test:'cool', advantage:'advantage' }`). Ключ навички — з каталогу `skills/catalog.ts` (точні `key`/спец.). Вердикт: умова цілком = навичка/спец. → `FULL`; ситуативне уточнення («that rely on smell», «to run and jump») → `PARTIAL` `["SK_SITUATIONAL"]`; що не виражається — без змін.
- **Таланти CM** (8): `modifyStat <CHAR_STATS[k]> flat 5` (×ранг групами). Mighty Arm/Deft Hands/Level Head/Sharp Mind/Steady Shooter/Winning Ways → `FULL`; Hale Constitution, Quick Feet → `PARTIAL ["CM_DERIVED"]` (Wounds/Move поза боєм).
- **Заклинання CM** (16): Boon-и `+10 X` на 6 раундів → `modifyStat <stat> flat 10 duration {rounds:6}`; Quicksilver Mind → `wfrpInt +20` і `initiative +20` на `{formula:'wpb'}`; Bark Hide → `wfrpT +20`, `wfrpAg −10`, `wfrpDex −10` на `wpb`; Feral Surge/Owl Counsel/Stalker Pelt — за описом. Прибрати `executionMode: 'manual'`, якщо ефекти покривають опис (як Mantle Ward). Овкаст «+2 SL: …» — наявною моделлю овкасту; якщо опис має варіант, якого модель не дає, — `PARTIAL` з причиною.
- **MAXW:** Soul Draw += rider `maxHpBoost { reduce:true, fromDamageDealt:true, amount:{percentOf:'eventDamage', value:50} }` → `FULL` (якщо «+1 SL у пул» лишається — `PARTIAL ["MC"]`); Vital Siphon += `heal { amount:{percentOf:'eventDamage', value:50}, target:'self' }` → `PARTIAL ["MC"]` (Fatigue).
- `verdicts.json`: прибрати закриті ключі лише там, де дані справді закривають; рядок без ключів → `FULL`. `pnpm content:coverage --template grim-d100` і `--template srd-5.2` → оновити `coverage-after.md` (до/після).
- Документація: `abilities.md` — запит `systemKind`, `PASSIVE_LIMIT_KINDS`, `rollModifier` (d20, порядок, ліміти лише при зміні результату), `wfrpTestMod`, стати `wfrp*` (`dynamic`), фільтр статів у редакторі; `battle.md` — точки кидка, `adjustDamageDice`/`adjustSpellAttack`, `RollModUse`/`applyRollUses`, список сейв-викликачів без лімітованих модів; `STATUS.md` — Ч6a/6b у «Нещодавно завершено», хвости (сейв-викликачі без `round`, versatile GWF, `CM_DERIVED`, `SK_SITUATIONAL`, 6c наступна).

- [ ] Тести: усі рядки `feats.json`/`spells.json` проходять валідатори (`wfrpIssues` порожній); Deep Scholar (Law) — `wfrpTestMod { test:'lore:law', sl:1 }`; Mighty Arm — `modifyStat wfrpS 5`; Strong Arm Boon — `duration.rounds === 6`; Soul Draw — rider `maxHpBoost`; регресія: рядки поза списком не змінені (порівняння з `git show HEAD:data/templates/grim-d100/spells.json` за slug).
- [ ] `pnpm template validate grim-d100`, `pnpm content:coverage` (обидва шаблони). Commit `feat(grim): skill test talents, characteristic talents and spells, soul draw riders; verdicts and docs`.

### Task 11 (контролер): Гейти

- [ ] `pnpm systems:index` — без диффу.
- [ ] `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`.
- [ ] `pnpm cycles` (0 нових), `pnpm test:ratchets` (`system-literals`, `system-imports`, `i18n`, `cyrillic-comments` не ростуть), `lib/__tests__/system-contract.test.ts`, `lib/__tests__/d6pool-battle.test.ts`.
- [ ] `pnpm lint:dirs --changed main`.
- [ ] Повний `pnpm test:run` (один раз).
- [ ] Фінальне Opus-рев'ю гілки за «Фокусом рев'ю» епіку й цього плану; фікси; `/simplify` (1 агент).
- [ ] Перевірка на стейджі (preview гілки) — бій d20 (GWF/Peerless) і WFRP (талант Lore, Boon) — або явно записати, що стейдж недоступний.
