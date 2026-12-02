# Покриття здібностей Ч5 — кубики й формули в значеннях. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають і `tsc` НЕ запускають** (рішення власника): пишуть тести, дозволено лише `pnpm exec eslint --fix <змінені файли>` (і там, де сказано, `pnpm systems:index`, `pnpm srd:build`, `pnpm template validate srd-5.2`, `pnpm content:coverage`). Контролер запускає `tsc` між пачками й один повний набір гейтів наприкінці (Task 12). Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю. Задачі видаються **пачками по 2** (одна диспетчеризація Sonnet-імплементера, задачі послідовно): П1 = T1+T2, П2 = T3+T4, П3 = T5+T6, П4 = T7+T8, П5 = T9+T10, П6 = T11; T12 — контролер. Зміна типу (union у схемі) — імплементер сам проходить **увесь** список читачів із задачі й `grep`-ом шукає решту; після кожної задачі код має компілюватися.

**Goal:** закрити Ч5 епіку: кубики у формулах, формули в тривалості й таргетингу, змінні WFRP, кинутий бонус (Bless/Bane/Hex…), зменшення max HP, `damageReduction`, `healMaximize`/`noHealing`/`deathSaveAdvantage`, вибухові кубики, `checkBonus`; дані SRD/Grim; документація Ч4 і Ч5.

**Architecture:** формула лишається рядком `{ formula }`; `expandDice` підставляє кубики (кидок або середнє) перед змінними, `evaluateFormula` не змінюється. Тривалість читається одним хелпером `durationRounds`; таргетинг перетворюється на числовий `CastTargeting` один раз на вході (каст на сервері, прицілювання в UI) хелпером `resolveTargeting`. Кинуті бонуси збирає `collectModifiers` окремим списком `rolls`, точки кидка кидають їх через `rng`. Зменшення max HP — `ActiveEffect.maxHpReduced`, повертається тим самим шляхом, що й `exhaustionHpHalved`. Імена змінних WFRP дає `systems/wfrp`, `deathSaveAdvantage` — модуль `deathsaves`; ядро систем не називає.

**Tech Stack:** TypeScript strict, Zod 4, Vitest, next-intl.

**Spec:** `docs/superpowers/specs/2026-12-02-ability-coverage-p5-dice-formulas.md` (авторитетна). Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Глобальні обмеження», «Що перевикористовуємо», «Частина 5», «Фокус рев'ю»). Формат — `docs/superpowers/plans/2026-12-02-ability-coverage-p4-plan.md`.

## Відхилення від спеки й уточнення «Стану до Ч5» (перевірено в коді)

1. **Grim DUR у `verdicts.json` — лише 4 рядки** (acid-veins, stag-leap, gloom-sight, owl-eyes), а не 133: 133 — це оцінка за описами в `gap-grim.md:34`. Описів зі словами WPB/FB/IB у `spells.json` — 26. Приріст метрики від DUR буде малим; формули все одно ставимо всім рядкам, де опис їх дає (дані правильні наперед).
2. **Валідатора формули немає:** `FormulaSchema = { formula: z.string().min(1) }` (`schema/common.ts:26`), редактор (`FlatField`/`AmountField`) теж не валідує — «приймати `NdM`» нема де; лише підказка в редакторі. Невалідна формула → `evaluateFormula` повертає 0 → клемп.
3. **`DurationSchema` спільна для здібностей і заклинань** (`schema/common.ts:22`, `flagBase`, `timed`, ~12 полів у `spells/model/schema.ts`) — формула стає доступною всюди. Читачів `duration.rounds` — 31 (повний список у Task 2); два з них читають через приведення типу (`cast/extension.ts:22`, `cast/begin-sustain.ts:11`) — TS їх не підсвітить.
4. **Таргетинг:** замість «хелпер у кожному споживачі» — числовий тип `CastTargeting` (та сама Zod-фабрика з числовими полями) і **один** `resolveTargeting(t, caster)` на входах: `castSpell` (`ChosenSpell.definition.targeting: CastTargeting`), сервер `cast-targets.ts`, клієнт `spell-pick.ts`/`useSpellBookTargets`/превʼю. Внутрішні функції `targeting/{aim,resolve,picked,kind-handlers}.ts` приймають `CastTargeting`. `SpellZone.rounds` теж приймає формулу (резолвиться разом). `createTerrain.rounds` лишається числом.
5. **`damageReduction` — прапорець** (`flag: 'damageReduction'`, як `resistance`), а не новий `kind`: тривалість/ціль дає `flagBase`, читання — `collectModifiers`. `amount` = ціле `1..100` або кубик (`DICE_RE`), не повний `Amount` (`percentOf`/`spellRoll` тут безглузді). `perTurn: 1` — один раз за **будь-який** хід на ціль (усі її perTurn-зменшення разом), скидається при кожному переході ходу.
6. **`deathSaveAdvantage` — прапорець модуля `deathsaves`** (`systems/deathsaves/rules/ability-flags.ts` за зразком `systems/morale`), не ядра: тоді `isEffectInSystem` сам ховає його в d100.
7. **`checkBonus`:** поля `skill?` (`DND_SKILLS`) і `checkAbility?` (не `ability` — у `modifyStat` уже є `saveAbility`). Стат ядра (`DYNAMIC_STATS`), читає лише d20 `rollCheck`; WFRP його ігнорує (як `savingThrow`).
8. **`fromDamageDealt`** лише підміняє шкоду події для цього ефекту на `state.dealtTo[id]` (шкода касту цій цілі після опору); сама величина пишеться наявним `amount: { percentOf: 'eventDamage', value: 100 }` (Harm, укуси) або `value: 50` (Soul Draw: «кожні 2 Wounds»). Укуси (піерсинг + некротика) зменшують на всю шкоду — наближення, записати.
9. **Ray of Enfeeblement:** у `damageBonus` немає `attackKind`; «атаки Силою» = наявне `filter: { kind: 'all', ability: 'strength' }`.
10. **`exploding.max`** відсутній → запобіжник `EXPLODE_SAFETY_CAP = 10` додаткових кубиків.
11. **Кинуті бонуси читають лише d20-точки** (атака зброєю, spell-атака, сейв, перевірка, шкода зброї, шкода заклинання). WFRP-пайплайн (`systems/wfrp/rules/combat/resolve-attack/setup.ts`) їх не кидає. Без `rng` (превʼю, баланс, AI, `averageAttackDamage`) — середнє.
12. **`MULTI_DAMAGE_UPCAST`** не робимо (0 рядків, як у спеці). `TEMPLATE_SIZE_CAP`: Storm of Vengeance/Tsunami/Sphinx/Tarrasque — розмір за текстом, клемп 300.

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`. Імена `wpb`/`fb`… — лише в `systems/wfrp/rules/ability-variables.ts`; прапорець смертельних сейвів — лише в `systems/deathsaves`.
- Кожне нове поле/прапорець/стат: Zod (лише опційні поля) + реєстр (`registry/effects/{index,flags,static}.ts` або `SystemFlagRows`) + редактор + summary (`abilityRegistry.summary.*`) + i18n `uk` і `en`.
- Старі числові значення (`duration.rounds`, `range`, `size`, `maxTargets`, `zone.rounds`, `maxHpBoost`, `modifyStat.flat`) валідні й дають ті самі результати — регресійний тест у кожній задачі.
- Стан бою — лише в пайплайні `runBattleMutation`; відповіді — дельти. Зменшення max HP — звичайний `ActiveEffect` (знімається `removeEffects`, живе не довше бою).
- Імпорти лише `@/…`; `lib/utils` не імпортує `lib/server`; цикли перевіряє `pnpm cycles` (контролер). `lib/utils/common/dice.ts` не імпортує нічого з `lib/utils/abilities`.
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; логіка — у чистих функціях/хуках.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена. Тести — у сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), серверні — `lib/server/battles/__tests__/mutations/fixtures.ts`; WFRP-учасник — як у `systems/wfrp/__tests__/canon/target-size.test.ts`.
- Дані — лише в джерелах (`scripts/srd/overrides/*`, `data/templates/grim-d100/spells.json`). JSON SRD — через `pnpm srd:build`. Публікація шаблонів — НЕ робиться.

## Review Focus

1. **Формула на «чужому» учаснику:** WFRP-формула (`wpb`) на d20-учаснику, d20-формула (`wis_mod`) на WFRP-учаснику, формула без кастера (summary/превʼю) — не падає, дає клемп у межі поля (тривалість ≥ 1, range ≥ 5), а не `NaN`/0 раундів — тести в Task 1 і Task 2.
2. **Сервер і UI бачать ті самі числа таргетингу:** формула з кубиком у `range`/`maxTargets` — середнє в обох місцях (не кидок), тож клієнтський приціл не розходиться з серверною перевіркою (422 при вибраній «зайвій» цілі) — тест у Task 3.
3. **Зменшення max HP на межах:** ціль на 0 HP/при смерті, зменшення більше за max (max = 1), два накладені зменшення знімаються по одному, `cleanse`/закінчення не піднімає поточні HP, удар з 0 шкоди не створює ефекту — тести в Task 6.
4. **Кидок бонусу при переданих клієнтом d20:** пресет-кидок d20 (`presetRoll`/`d20Roll`) не відміняє серверний кидок 1d4 Bless; два удари — два різні кидки; у превʼю/середніх — середнє, без `rng` не падає — тести в Task 4.
5. **`damageReduction perTurn`:** удар, зведений до 0, все одно витрачає зменшення; наступний хід (будь-чий) його повертає; зменшення застосовується після відсоткового опору й до порогу шкоди, шкода не стає від'ємною — тести в Task 7.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/common/dice.ts` | `expandDice`, `explodeRolls` |
| `lib/utils/abilities/engine/core/{amount,flat,duration(new),dice-bonus(new),collect-modifiers}.ts` | формули, тривалість, кинуті бонуси |
| `systems/wfrp/rules/{ability-variables(new),ability-install}.ts` | змінні WFRP |
| `lib/utils/abilities/schema/{common,effects,kinds}.ts`, `lib/utils/spells/model/schema.ts` | схеми |
| `lib/utils/battle/spell/targeting/values.ts` (new) + споживачі | `CastTargeting`, `resolveTargeting` |
| `systems/d20/rules/{attack/roll,saves/roll-save,checks/roll-check}.ts`, `lib/utils/battle/spell/{cast/outcome,power}.ts`, `lib/utils/battle/damage/impl.ts` | точки кидка |
| `lib/utils/abilities/registry/effects/hp.ts`, `lib/utils/battle/conditions/query.ts`, `lib/utils/battle/turn/{effects,turn-start,end-turn-cleanup,advance-turn}.ts` | max HP, лікування, скидання |
| `lib/utils/battle/resistance/index.ts`, `lib/utils/battle/damage/consequences.ts` | `damageReduction` |
| `systems/deathsaves/rules/{ability-flags,ability-flag-rows}.ts` (new) | `deathSaveAdvantage` |
| `components/abilities/fields/{FlatField,DurationField,AmountField}.tsx`, `components/spells/form/fields/{NumberOrFormulaInput(new),SpellTargetingFields,SpellFormPowerFields}.tsx` | редактор |
| `scripts/srd/overrides/{spells,spells-riders,monster-actions}.ts`, `data/templates/grim-d100/spells.json`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}` | дані |

---

### Task 1 (П1): Кубики у формулах + змінні WFRP

**Files:**
- Modify: `lib/utils/common/dice.ts`, `lib/utils/abilities/engine/core/{amount,flat}.ts`, `systems/wfrp/rules/ability-install.ts`, `components/abilities/fields/{FlatField,AmountField}.tsx`, `messages/{uk,en}/abilities.json` (`fields.formulaDice`)
- Create: `systems/wfrp/rules/ability-variables.ts`
- Test: `lib/utils/common/__tests__/expand-dice.test.ts`, `lib/utils/abilities/engine/core/__tests__/formula-dice.test.ts`, `systems/wfrp/__tests__/rules/ability-variables.test.ts`

**Interfaces (Produces):**
```ts
// lib/utils/common/dice.ts
export type DiceMode = (() => number) | 'average' | 'max';
/** Replaces every NdM token with its roll/average/max in parentheses; the rest of the formula is untouched */
export function expandDice(formula: string, mode: DiceMode): string;
export const formulaHasDice = (formula: string): boolean;
// systems/wfrp/rules/ability-variables.ts
export const WFRP_ABILITY_VARIABLES: AbilityVariables; // ws…fel + wsb, bsb, sb, tb, ib, agb, dexb, intb, wpb, fb
```

**Decisions:**
- Токен: `/(?<![A-Za-z0-9_])(\d+)d(\d+)(?![A-Za-z0-9_])/g` (не чіпає `dex`, `wpb`, `x2d6`). Кидок — `rollDice(\`${n}d${m}\`, rng)`, середнє — `n*(m+1)/2`, максимум — `n*m`; підстановка `(${value})`.
- `resolveFlat` (формула): `evaluateFormula(expandDice(f, 'average'), formulaContext(owner))` — середнє (оцінки сили, summary, `percent`). `resolveAmount` (формула): `expandDice(amount.formula, input.rng)`. Без кубиків рядок не змінюється → старі формули дають той самий результат.
- WFRP: `value(participantChars(p), key)` і `bonus(...)` з `systems/wfrp/rules/characteristics/derive.ts`; ключі з `CHARACTERISTIC_KEYS`; бонусні імена — явна мапа (`fel` → `fb`, решта `<key>b`). `WFRP_ABILITY_MODULE.variables = WFRP_ABILITY_VARIABLES`. На d20-учаснику `participantChars` дає дефолти (`value` ≥ 1) — не падає.
- Редактор: у режимі формули під списком змінних — рядок `t('formulaDice')` («Кубики: 1d4, 2d6 — кидаються при застосуванні, у підсумку — середнє» / en).

- [ ] Тести: `expandDice('1d4+wpb','average') === '(2.5)+wpb'`; `'max'` → `'(4)+wpb'`; з `rng` (послідовність → 3) → `'(3)+wpb'`; `'floor(prof/2)'`, `'dex*2'`, `'x2d6'` не змінюються; `'2d6*2'` у середньому = 14 через `evaluateFormula`. `resolveAmount({formula:'1d4+2'})` з детермінованим `rng` → кидок+2; `resolveFlat({formula:'1d4'})` → 2 (floor 2.5). WFRP-учасник WP 42 → `wpb` 4, `wp` 42, Fel 31 → `fb` 3; `variableNamesOf(d20Composition)` без `wpb`, `variableNamesOf(wfrpComposition)` з `wpb`; `merge` без колізій (інсталяція всіх модулів не кидає); `wpb` на d20-учаснику — число (не `NaN`). Регресія: `{formula:'3 * floor(lost_hp_percent / 10)'}` — те саме значення.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): dice in formulas, wfrp characteristic variables`.

### Task 2 (П1): Формула в тривалості

**Files:**
- Create: `lib/utils/abilities/engine/core/duration.ts`
- Modify: `lib/utils/abilities/schema/common.ts`, `lib/utils/spells/model/schema.ts` (`AnchoredZoneSchema.duration` → `DurationSchema`), `lib/utils/abilities/segments.ts` (`durationSeg`/`durationOf`), `lib/utils/duration/format.ts` (`durationRef` лишається `number`), `components/abilities/fields/{DurationField,FlatField}.tsx`, усі читачі нижче, `messages/{uk,en}/abilityRegistry.json` (`summary.durationFormula`)
- Test: `lib/utils/abilities/engine/core/__tests__/duration.test.ts`, `lib/utils/battle/spell/cast/__tests__/duration-formula.test.ts`

**Interfaces (Produces):**
```ts
// schema/common.ts — FormulaSchema оголосити ВИЩЕ DurationSchema
export const RoundsSchema = z.union([z.number().int().min(1).max(MAX_DURATION_ROUNDS), FormulaSchema]);
export const DurationSchema = z.object({ rounds: RoundsSchema });
export type Rounds = z.infer<typeof RoundsSchema>;
// engine/core/duration.ts
export function roundsValue(r: Rounds, owner: BattleParticipant | undefined, rng?: Rng): number; // clamp 1..MAX_DURATION_ROUNDS
export const durationRounds = (d: Duration, owner: BattleParticipant | undefined, rng?: Rng): number;
// segments.ts
export const durationSeg = (rounds: Rounds): Segment; // formula → seg('summary.durationFormula', { formula })
export const durationOf = (d?: { rounds: Rounds }): SegmentParam;
```

**Decisions:**
- `roundsValue`: число → як є; формула → `Math.floor(evaluateFormula(expandDice(f, rng ?? 'average'), owner ? formulaContext(owner) : {}))`, `NaN`/нескінченність → 1, клемп `1..MAX_DURATION_ROUNDS`. Імпорт `formulaContext` із `./flat`.
- Обчислювати **один раз на застосування ефекту** (поза циклом по цілях) — усі цілі одного касту отримують однакову тривалість. Власник — кастер/власник здібності (`owner`/`state.caster`/`findParticipant(ps, input.ownerId)`); `rng` — `ctx.rng`/`flow.ctx.rng`.
- Runtime-читачі (кожен переходить на `durationRounds(...)`, у логах `durationRef(<обчислене число>)`): `lib/utils/battle/spell/cast/{grant-spell.ts:55, anchored-zone.ts:50, transform.ts:38, grant-cast.ts:74,103, grant-ability.ts:94, summon-inline.ts:66,74, hit-rider.ts:73}`, `lib/utils/abilities/registry/effects/{static.ts:58, state/index.ts:65,151,186,464,475, hp.ts:345,366,509,529, control.ts:70,83,145,169, state/marks.ts:59}`.
- Через приведення типу (TS не підсвітить): `cast/extension.ts withDuration(e, mul)` → `withDuration(e, mul, caster)`: формула → `roundsValue(own.rounds, caster)` (середнє), далі `scaled`; `applyCastExtension` передає `ctx.caster`. `cast/begin-sustain.ts:11` `effectRounds(e)` → `roundsValue(..., caster)` (передати кастера з виклику).
- Summary-читачі передають `e.duration.rounds` як є: `describe-spell-only.ts` ×6, `registry/effects/index.ts:343,440,488`, `hp.ts:538`, `control.ts:180,185`.
- Редактор: `FlatField` отримує проп `noScale?: boolean` (ховає режим `scale`); `DurationField` = `<FlatField noScale value={value?.rounds} onChange={(v) => onChange(v === undefined ? undefined : { rounds: v as Rounds })} />`.

- [ ] Тести: схема — `{rounds:{formula:'wpb'}}` валідна, `{rounds:0}` і `{rounds:{formula:''}}` — ні, `{rounds:10}` — як раніше. `roundsValue`: 7 → 7; `'wpb'` у WFRP WP 42 → 4; `'wpb*10'` → 40; d20 `'wis_mod'` WIS 16 → 3; `'0'` → 1; `'99999'` → `MAX_DURATION_ROUNDS`; `'1d4'` з `rng` → кидок; без `owner` → 1 (не `NaN`). Каст: `grantAbility` з `duration: {rounds:{formula:'wpb'}}` від WFRP-кастера → `ActiveEffect.duration === 4`; той самий ефект на 2 цілі з формулою `'1d4'` → однакова тривалість обом; `applyCastExtension` з `durationMul: 2` і формулою `wpb`=4 → 8. Summary формули рендерить `summary.durationFormula`. Регресія: існуючі тести з числовою тривалістю не змінюються.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): formula durations (wpb rounds) with one resolver`.

### Task 3 (П2): Формули в таргетингу, ліміти, редактор

**Files:**
- Create: `lib/utils/battle/spell/targeting/values.ts`, `components/spells/form/fields/NumberOrFormulaInput.tsx`
- Modify: `lib/utils/spells/model/schema.ts` (фабрика таргетингу, `SpellZoneSchema.rounds`, `template.size` ≤ 300), `lib/utils/abilities/schema/effects.ts` (`PushSchema.feet` ≤ 60), `lib/utils/battle/spell/cast/{index.ts,state.ts,extension.ts,begin-sustain.ts}`, `lib/utils/battle/spell/targeting/{aim,resolve,picked,kind-handlers}.ts`, `lib/server/battles/mutations/spell/cast-targets.ts`, `lib/utils/battle/flows/spell-pick.ts`, `lib/hooks/battle/useSpellBookTargets.ts`, `lib/utils/battle/fx/spell-preview.ts`, `lib/utils/battle/spell/{attack-type,auto-reaction}.ts`, `lib/utils/battle/reaction/offers.ts:156`, `lib/utils/spells/model/labels.ts`, `components/spells/form/{targeting-of.ts,fields/SpellTargetingFields.tsx,fields/SpellFormPowerFields.tsx}`, `messages/{uk,en}/spellEditor.json`
- Test: `lib/utils/battle/spell/targeting/__tests__/values.test.ts`, `lib/utils/spells/model/__tests__/targeting-formula-schema.test.ts`, `lib/utils/battle/flows/__tests__/spell-pick-formula.test.ts`

**Interfaces (Produces):**
```ts
// spells/model/schema.ts
const targetingSchema = <N extends z.ZodType>(num: (n: z.ZodNumber) => N) => z.discriminatedUnion('kind', [...]); // the current union, numeric fields wrapped by num()
export const SpellTargetingSchema = targetingSchema((n) => z.union([n, FormulaSchema]));
export const CastTargetingSchema = targetingSchema((n) => n); // types only, never parsed from storage
export type SpellTargeting = z.infer<typeof SpellTargetingSchema>;
export type CastTargeting = z.infer<typeof CastTargetingSchema>;
export const TARGETING_BOUNDS = { range: [5, 600], size: [5, 300], maxTargets: [1, 20], zoneRounds: [1, ZONE_MAX_ROUNDS] } as const;
// targeting/values.ts
export function targetingNumber(v: number | { formula: string }, caster: BattleParticipant | null | undefined, bounds: readonly [number, number]): number;
export function resolveTargeting(t: SpellTargeting, caster: BattleParticipant | null | undefined): CastTargeting;
export const formulaText = (v: number | { formula: string }): string | number;
// cast/state.ts
export type ChosenSpell = Omit<CastableSpell, 'definition'> & { definition: Omit<SpellDefinition, 'effects' | 'targeting'> & { effects: Effect[]; targeting: CastTargeting } };
```

**Decisions:**
- Поля з формулою: `range` (усі kind-и з `rangeField`), `template.size`, `area/template.maxTargets`, `template.zone.rounds`. `targetingNumber`: формула → `evaluateFormula(expandDice(f, 'average'), formulaContext(caster))` (**завжди середнє** — UI має знати число до касту), `floor`, клемп у `bounds`; без кастера → нижня межа.
- `resolveTargeting` — чиста мапа по kind, числові поля через `targetingNumber`, решта копіюється; числові вхідні значення повертаються як є (регресія байт-у-байт).
- Входи (резолвлять рівно один раз): `castSpell` (`cast/index.ts:28`, `targeting: resolveTargeting(source.definition.targeting, params.caster)`); `cast-targets.ts` (одна локальна `const targeting = resolveTargeting(definition.targeting, caster)` для `resolveSpellTargets` і решти читань у файлі); `spell-pick.ts` (`spellDefinition(s)` лишається stored; у `buildSpellPick`/`spellAimTargets`/`spellTargetCandidates`/`spellTargetInRange` — `resolveTargeting(def.targeting, scene.caster)`); `useSpellBookTargets` (з `caster`); `spell-preview.ts`, `attack-type.ts`, `auto-reaction.ts`, `reaction/offers.ts` (прибрати `as number`) — резолв з наявним кастером. Внутрішні аліаси `SpellTargetingDef` у `targeting/{aim,resolve,picked,kind-handlers}.ts` → `CastTargeting`.
- `begin-sustain.ts:52` (`def.targeting.zone?.rounds`) читає з `ChosenSpell` — уже число. `extension.ts` (`t.range`, `t.size`, `t.maxTargets`) — те саме.
- `labels.ts` показує `formulaText(...)` (stored таргетинг, без кастера).
- Редактор: `NumberOrFormulaInput` — `{ id, value: number | {formula} | undefined, min, max, onChange, variables: string[] }`: перемикач «число/формула» (`SelectField`), число — наявний `BoundedNumberInput`, формула — `Input` + підказка змінних (ключ `abilities.fields.variables` і `formulaDice`). `variables` бере батько з `useAbilityComposition(campaignId)` (форма знає `campaignId`, див. `SpellFormEffects.tsx:130`). Використати для range/size/maxTargets (`SpellTargetingFields`, `SpellRangeInput`) і zone rounds (`SpellFormPowerFields.tsx:106`). `targeting-of.ts` при зміні kind переносить значення як є (формулу теж).

- [ ] Тести: схема — `range: {formula:'wp*3'}`, `size: 300`, `maxTargets: {formula:'wpb'}`, `zone.rounds: {formula:'wpb'}` валідні; `size: 301`, `push.feet: 65` — ні; `push.feet: 60` — так. `resolveTargeting` WFRP WP 42: `range 'wp*3'` → 126; WP 250 → 600 (клемп); `maxTargets 'wpb'` WP 9 → 1 (клемп знизу); `'1d4+1'` → 3 (середнє); без кастера → нижня межа; числовий таргетинг → `toEqual` вхідному. Паритет (Review Focus 2): для того ж кастера `buildSpellPick(...).maxTargets` і `resolveTargeting(def.targeting, caster).maxTargets` однакові; `resolveSpellTargets` з `CastTargeting` і 2 обраними цілями при `maxTargets` формули = 1 → помилка (як серверний 422-шлях). Регресія: наявні тести таргетингу без змін.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells): formula range, area size and target count (one resolver for server and UI)`.

### Task 4 (П2): Кинутий бонус (`roll`)

**Files:**
- Create: `lib/utils/abilities/engine/core/dice-bonus.ts`
- Modify: `lib/utils/abilities/schema/effects.ts` (`ModifyStatSchema`, `DamageBonusSchema`), `lib/utils/abilities/engine/core/{collect-modifiers,effect-strength}.ts`, `lib/utils/battle/attack/bonus-math.ts`, `systems/d20/rules/attack/roll.ts`, `lib/utils/battle/types/attack.ts`, `lib/utils/battle/attack/process/run.ts`, `lib/utils/battle/spell/cast/outcome.ts` (~139 атака, гілка сейву), `systems/d20/rules/saves/roll-save.ts` (~244), `lib/utils/battle/saves/types.ts`, `lib/utils/battle/damage/impl.ts`, `lib/utils/battle/attack/process/compute.ts` (~130), `lib/utils/battle/spell/power.ts`, `lib/utils/battle/spell/cast/{build-state,effects}.ts` (передати `rng` у `computeSpellPower`), `lib/utils/abilities/registry/effects/{index,static}.ts`, `messages/{uk,en}/{abilityRegistry,abilities,battleLog}.json`
- Test: `lib/utils/abilities/engine/core/__tests__/dice-bonus.test.ts`, `systems/d20/__tests__/rules/attack/bless-roll.test.ts`, `lib/utils/battle/damage/__tests__/dice-damage-bonus.test.ts`

**Interfaces (Produces):**
```ts
// schema/effects.ts
export const DiceBonusSchema = z.string().regex(/^[+-]?\d+d\d+$/);
export const ROLL_STATS = ['attackBonus', 'savingThrow'] as const; // Task 5 adds 'checkBonus'
ModifyStatSchema += { roll: DiceBonusSchema.optional() } // refine: roll only for ROLL_STATS → 'abilities.validation.rollStat'
DamageBonusSchema += { roll: DiceBonusSchema.optional() }
// hasValue: flat | percent | roll
// collect-modifiers.ts
export interface DiceBonus { dice: string; times: number; label: LogLine }
ModifierEntry += { roll?: string; times?: number };
ModifierResult += { rolls: DiceBonus[] };
// dice-bonus.ts
export interface BonusDieRoll { label: LogLine; dice: string; value: number }
export function rollDiceBonuses(bonuses: readonly DiceBonus[], rng?: Rng): { total: number; rolls: BonusDieRoll[] }; // no rng → floor(sum of averages), rolls []
export function diceBonusLine(who: string, rolls: readonly BonusDieRoll[]): LogLine; // battleLog.diceBonus { who, list }
// bonus-math.ts
export function attackDiceOf(attacker, attack, participants?, extra?): DiceBonus[];
// AttackRollResult / SaveRollResult / CheckRollResult (Task 5) += bonusDice?: BonusDieRoll[]
// damage impl context += rng?: Rng; computeSpellPower input += rng?: Rng
```

**Decisions:**
- `entryOf`: ефект з `roll` дає `flat` за `effect.flat` (може бути 0) **плюс** `roll`, `times = multiplier` (`perMark`); `push` додає `{ dice: roll, times, label }` у `result.rolls`. Знак — частина рядка (`-1d4` → від'ємний кидок).
- Точки кидка (`rng` — серверний; пресет d20 від клієнта не впливає на кубик бонусу):
  - d20 атака зброєю: `calculateAttackRoll` — `const dice = rollDiceBonuses(attackDiceOf(...), rngOf(opts))`; `totalAttackValue += dice.total`; `attackBonus` у результаті — без кубиків; `bonusDice: dice.rolls`. `run.ts` пушить `diceBonusLine(attacker.name, …)` у `flow.messages`, якщо список непорожній.
  - spell-атака (`outcome.ts:139`): `collectModifiers(...)` вже викликається — взяти `.rolls`, кинути `state.rng`, додати до `bonus`, рядок у `flow.messages`.
  - d20 сейв (`roll-save.ts:244`): кидок через `input.rng` у `bonus`; `bonusDice` у результаті; рядок пушить `resolveOutcome` (гілка сейву касту) і `fireTrigger` (зона), інші виклики — лише сума.
  - шкода зброї (`impl.ts`): для кожного запису з `roll` — кидок (`context.rng`) або середнє; рядок розбивки `stepRow(e.label, \`${signed(v)} (${dice})\`, prefix)`; додається до плоскої суми. `compute.ts` передає `rng: params.rng`.
  - шкода заклинання (`power.ts`, запит `damage: { kind: 'magic' }`): так само; `build-state.ts` і `distanceDamage` (`cast/effects.ts`) передають `rng`.
- `effect-strength.ts`: `roll` враховується середнім (`diceAverage`), щоб баланс/AI бачили Bless.
- Реєстр: поле `{ name: 'roll', input: 'text', optional: true }` у `modifyStat` і `damageBonus` (для `modifyStat` — `visibleWhen: (v) => ROLL_STATS.includes(v.stat)`); summary — додатковий сегмент `summary.effects.rollBonus { dice }`.

- [ ] Тести: Bless — дві атаки одного кастера з seed-`rng` → два різні `bonusDice[0].value`, кожен у `totalAttackValue`, обидва рядки `battleLog.diceBonus` у лозі (тест-кейс спеки); з пресет-`d20Roll` кубик бонусу все одно кидається; Bane `-1d4` віднімає; сейв `+1d4` → `bonusDice` у `SaveRollResult`, `total` включає кидок; `damageBonus { filter: {kind:'all', ability:'strength'}, roll: '-1d8' }` зменшує шкоду атаки Силою й не чіпає Спритність; `perMark` ×2 → `times: 2`, два кидки; без `rng` (`averageAttackDamage`) — середнє, без падіння; схема: `roll` на `stat: 'armor'` — помилка, `roll: '1d4+1'` — помилка; регресія: записи без `roll` → `rolls: []`, ті самі суми.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): rolled bonus dice on attack, save and damage (bless, bane, hex)`.

### Task 5 (П3): `checkBonus`, `healMaximize`, `noHealing`

**Files:**
- Modify: `lib/utils/abilities/schema/{kinds,effects}.ts`, `lib/utils/abilities/engine/core/{collect-modifiers,amount}.ts`, `systems/d20/rules/checks/roll-check.ts`, `lib/utils/battle/saves/types.ts` (`CheckRollResult.bonusDice?`), `lib/utils/abilities/registry/effects/{hp,flags,static}.ts`, `lib/utils/battle/spell/cast/effects.ts` (`baseFor`), `lib/utils/battle/turn/effects.ts` (`applyHOTEffects`), регенерація на старті ходу (`regenerationOf` у `lib/utils/battle/damage/regen-guard.ts` / виклик у `turn/turn-start.ts`), `messages/{uk,en}/{abilityRegistry,abilityText,abilities}.json`
- Create: `lib/utils/abilities/engine/core/heal-flags.ts`
- Test: `systems/d20/__tests__/rules/checks/check-bonus.test.ts`, `lib/utils/abilities/registry/__tests__/heal-flags.test.ts`

**Interfaces:**
```ts
// kinds.ts: DYNAMIC_STATS += 'checkBonus'; ROLL_STATS += 'checkBonus'
ModifyStatSchema += { skill: z.enum(DND_SKILLS).optional(), checkAbility: z.enum(ABILITY_KEYS).optional() } // refine: only with stat 'checkBonus'
ModifierQuery stat-variant += { skill?: DndSkill; checkAbility?: AbilityKey }
FlagSchema += z.object({ ...flagBase, flag: z.literal('healMaximize') }), z.object({ ...flagBase, flag: z.literal('noHealing') })
// heal-flags.ts
export function healFlagsOf(ps: BattleParticipant[], id: string): { maximize: boolean; blocked: boolean };
// amount.ts resolveAmount input += maximize?: boolean  (dice string → diceMax, formula → expandDice(f,'max'))
```

**Decisions:**
- `matchesQuery`: `(!effect.skill || effect.skill === query.skill) && (!effect.checkAbility || effect.checkAbility === query.checkAbility)`.
- `roll-check.ts bonusFrom`: `+ collectModifiers(ps, id, { stat: 'checkBonus', skill, checkAbility: abilityOf(subject) }).flat`; `rollCheck` кидає `.rolls` через `rng` (Task 4 хелпер), `bonusDice` у результаті; `passivePerception` додає `flat` + середнє кубиків. Без `skill`/`checkAbility` — бонус до всіх перевірок.
- `applyHeal`: `const f = healFlagsOf(ps, id)`; `f.blocked` → лог `abilityText.log.noHealing { target }`, `continue`; `resolveAmount(..., maximize: f.maximize)`. `tempHp` не блокується.
- Заклинання: `baseFor` для heal-ефектів — `healFlagsOf(state.flow.ps, id).maximize ? computeSpellPower({ ...як у build-state, rolls: state.diceRolls.map(() => state.diceSides) }).heal : state.power.heal`.
- `applyHOTEffects` і регенерація: ціль із `noHealing` (через `healFlagsOf([p], id)`) не лікується (рядок у лог не потрібен).
- Реєстр прапорців: `plain('healMaximize')`, `plain('noHealing')` (`flag-kit`); `modifyStat` поля `skill` (select `DND_SKILLS`, optional, `visibleWhen stat === 'checkBonus'`), `checkAbility` (select `ABILITY_KEYS`, optional, те саме).

- [ ] Тести: Pass without Trace `checkBonus { skill: 'stealth', flat: 10 }` → `rollCheck` stealth +10, perception без змін; `checkAbility: 'strength'` діє на athletics і на сиру Силу; Guidance `roll: '+1d4'` → `bonusDice` у `CheckRollResult`; Beacon `healMaximize`: `heal '2d8+3'` → 19; spell heal з rolls [1,1] d8 → `16 + мод`; `noHealing`: heal пропущено з рядком, HoT і регенерація пропущені, `tempHp` працює; регресія: без прапорців — ті самі HP; схема: `skill` з `stat: 'armor'` — помилка.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): check bonus stat, maximized and blocked healing flags`.

### Task 6 (П3): Зменшення max HP

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`MaxHpBoostSchema`), `types/battle.ts` (`ActiveEffect.maxHpReduced?`), `lib/utils/abilities/registry/effects/{hp,index}.ts`, `lib/utils/battle/spell/cast/{effects,state}.ts`, `lib/utils/battle/conditions/query.ts`, `lib/utils/battle/turn/{effects,turn-start,end-turn-cleanup}.ts`, `messages/{uk,en}/{abilityRegistry,abilityText}.json`
- Test: `lib/utils/abilities/registry/__tests__/max-hp-reduce.test.ts`, `lib/utils/battle/spell/cast/__tests__/harm-max-hp.test.ts`

**Interfaces:**
```ts
MaxHpBoostSchema += { reduce: z.literal(true).optional(), fromDamageDealt: z.literal(true).optional(), duration: DurationSchema.optional() }
// refine: fromDamageDealt/duration only with reduce → 'abilities.validation.reduceOnly'
ActiveEffect += { /** Max HP taken by this effect; given back when it ends */ maxHpReduced?: number };
// conditions/query.ts: restoreExhaustionHp → restoreMaxHp (sums exhaustionHpHalved + maxHpReduced); all callers renamed
export function restoreMaxHp(p: BattleParticipant, removed: ActiveEffect[]): BattleParticipant;
// cast/state.ts readsEventDamage += e.kind === 'maxHpBoost' && e.fromDamageDealt === true
```

**Decisions:**
- `applyMaxHpBoost` з `reduce`: `amount` як зараз (`eventDamage(input.event)` бере подію); `amount ≤ 0` → нічого; `cut = Math.min(amount, max − 1)`; `cut ≤ 0` → нічого; `maxHp − cut`, `currentHp = Math.min(currentHp, newMax)` (не нижче поточного 0); ефект через `addActiveEffect(t, { id, name: ability.name, type: 'debuff', effects: [], maxHpReduced: cut, duration: effect.duration ? durationRounds(effect.duration, owner, ctx.rng) : PERMANENT_ROUNDS, source }, ctx.round)`; лог `abilityText.log.maxHpReduced { ability, target, amount: cut }`. Без `reduce` — поточна поведінка без змін.
- Подія для касту: `cast/effects.ts runEffect` — `damage: effect.kind === 'maxHpBoost' && effect.fromDamageDealt ? (state.dealtTo?.[ids[0]] ?? 0) : state.dealt`; `readsEventDamage` гарантує порядок «після шкоди» (resolve-effects.ts:114).
- Повернення: `restoreMaxHp` у `removeEffects` (`query.ts:133`, вже є для виснаження), `end-turn-cleanup.ts:88`, `countDownRoundEffects` (`turn/effects.ts`, порахувати знятих і застосувати), шлях `countDownAtTurnStart` у `turn-start.ts:354` (знятими є ті, кого нема в `kept`). Поточні HP не піднімаються. `cleanse` знімає `debuff` через `removeEffects` → Greater/Lesser Restoration повертають max (Lesser — наближення, записати в STATUS).
- Реєстр: поля `reduce` (toggle), `fromDamageDealt` (toggle, `visibleWhen reduce`), `duration` (`visibleWhen reduce`); summary `summary.effects.maxHpReduce { amount, fromDamage }` (ICU select).

- [ ] Тести (тест-кейси спеки): Harm — `dealDamage` + `maxHpBoost { reduce, fromDamageDealt, amount: {percentOf:'eventDamage', value:100} }`: max зменшено на фактичну (після опору) шкоду, поточні ≤ max, max ≥ 1; ціль на 0 HP лишається 0; `cleanse` повертає max, поточні не ростуть; `duration: {rounds: 2}` — спадає через `countDownRoundEffects` або end-turn шлях і повертає max; два накладені зменшення — зняття одного повертає лише його частку; Soul Draw `value: 50` при 7 шкоди → −3; 0 шкоди (промах/імунітет) → ефекту немає; регресія: `maxHpBoost { amount: 5 }` — +5 max і поточних, як раніше.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): max hp reduction from damage dealt, restored when the effect ends`.

### Task 7 (П4): `damageReduction`

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`FlagSchema`), `types/battle.ts` (`battleData.damageReductionUsed?: true`), `lib/utils/battle/resistance/index.ts`, `lib/utils/battle/damage/consequences.ts`, `lib/utils/battle/turn/advance-turn.ts`, виклики `applyResistance` з доступним `rng` (`attack/process/compute.ts:201`, `spell/cast/effects.ts:316`, `damage/resisted-ability-damage.ts:48`, `registry/effects/hp.ts:116`), `lib/utils/abilities/registry/effects/flags.ts`, `messages/{uk,en}/{abilityRegistry,battleLog}.json`
- Test: `lib/utils/battle/resistance/__tests__/damage-reduction.test.ts`

**Interfaces:**
```ts
FlagSchema += z.object({ ...flagBase, flag: z.literal('damageReduction'),
  amount: z.union([z.number().int().min(1).max(100), z.string().regex(DICE_RE)]),
  damageTypes: z.array(z.string().trim().min(1).max(40)).min(1).max(13).optional(),
  perTurn: z.literal(1).optional() })
ResistanceOptions += { rng?: Rng };
export function perTurnReductionApplies(target: BattleParticipant, damageType: string, participants?: BattleParticipant[]): boolean;
```

**Decisions:**
- `applyResistance`: після `applyPercentResistance`, перед порогом — `reductionStep`: записи прапорця, що збігаються за `damageTypes` (через `matchesDamageType`, без `damageTypes` — будь-яка), без `perTurn` або з `perTurn` і `!target.battleData.damageReductionUsed`; значення = число або `rollDice(amount, rng)` / `floor(diceAverage)` без `rng`; `finalDamage = max(0, final − sum)`; рядок `battleLog.resistance.reduction { label, value }`, крок `{ kind: 'flat', side: 'target', value: −sum, after }`.
- Витрата: `applyDamageConsequences` — якщо `input.damageType` і `perTurnReductionApplies(input.before, input.damageType, input.participants)` → `damageReductionUsed: true` на учаснику результату (навіть при `amount === 0`, тобто до раннього `return` по `amount <= 0`).
- Скидання: у `advance-turn.ts` при переході ходу — усім учасникам із `damageReductionUsed` прибрати поле (лише їм — дельти малі).
- Реєстр: поля `amount` (text), `damageTypes` (strings, optional), `perTurn` (select `[1]`, optional); describe `flagSeg('damageReduction', { amount, types, perTurn })`.

- [ ] Тести (тест-кейс спеки): `damageReduction { amount: '1d4', perTurn: 1 }` — перший удар зменшено (seed), другий у тому ж ході — ні; після `advanceTurn` — знову діє; удар 2 при кидку 4 → 0 шкоди й зменшення витрачене (Review Focus 5); `damageTypes: ['fire']` не чіпає slashing; без `perTurn` — кожен удар; порядок: опір 50% від 10 → 5, потім −3 → 2; поріг шкоди після зменшення; без `rng` — середнє; регресія: ціль без прапорця — `applyResistance` той самий результат.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): damage reduction flag with once-per-turn use`.

### Task 8 (П4): Вибухові кубики заклинання + `deathSaveAdvantage`

**Files:**
- Modify: `lib/utils/common/dice.ts`, `lib/utils/spells/model/schema.ts` (`SpellDefinitionSchema.exploding`), `lib/utils/battle/spell/cast/build-state.ts`, `components/spells/form/fields/SpellFormPowerFields.tsx`, `systems/deathsaves/rules/{ability-install,roll}.ts`, `messages/{uk,en}/{spellEditor,battleLog,abilityRegistry}.json`
- Create: `systems/deathsaves/rules/{ability-flags,ability-flag-rows}.ts` (зразок — `systems/morale/rules/ability-flags.ts`, `ability-flag-rows.ts`); після — `pnpm systems:index`
- Test: `lib/utils/common/__tests__/explode-rolls.test.ts`, `lib/utils/battle/spell/cast/__tests__/exploding.test.ts`, `systems/deathsaves/__tests__/death-save-advantage.test.ts`

**Interfaces:**
```ts
// dice.ts
export const EXPLODE_SAFETY_CAP = 10;
/** Extra rolls: every max face adds one die (extra dice explode too) until `cap` extra dice */
export function explodeRolls(rolls: readonly number[], sides: number, cap: number, rng: () => number): number[];
// spells/model/schema.ts
SpellDefinitionSchema += { exploding: z.object({ max: FlatSchema.optional() }).optional() }
// systems/deathsaves/rules/ability-flags.ts
export const DEATHSAVES_FLAG_SCHEMAS = [z.object({ ...flagBase, flag: z.literal('deathSaveAdvantage') })] as const;
```

**Decisions:**
- `build-state.ts`: якщо `def.exploding` і `params.dice?.sides` — `cap = Math.max(0, Math.min(EXPLODE_SAFETY_CAP, def.exploding.max === undefined ? EXPLODE_SAFETY_CAP : resolveFlat(def.exploding.max, readyCaster)))`; `extra = explodeRolls(allRolls, sides, cap, input.rng)`; `allRolls` += `extra`, `diceCount` += `extra.length`; рядок `battleLog.spell.exploded { count }` у `flow.messages`, якщо `extra.length`. Кидки клієнта не змінюються, додаткові — серверні.
- Редактор: секція потужності — перемикач «Вибухові кубики» + `NumberOrFormulaInput` (Task 3) для `max` (`min 1`, `max 10`); підпис спелу в редакторі, summary окремо не потрібен (spell-level поле, як `upcastDice`).
- `deathSaveAdvantage`: схема + рядок `plain('deathSaveAdvantage')` у `DEATHSAVES_FLAG_ROWS`, `DEATHSAVES_ABILITY_MODULE.flagRows`; `pnpm systems:index` додає список у `lib/utils/abilities/schema/system-flags.ts`. `rollDeathSave(p, rng)`: якщо `collectModifiers([p], id, { flag: 'deathSaveAdvantage' }).flags.length` → `Math.max(rollDie(20, rng), rollDie(20, rng))`, у повідомленні — позначка переваги (`battleLog` ключ модуля поруч з наявним). i18n рядка прапорця — там, де `moraleChance` (`messages/*/abilityRegistry.json`, `abilityEditor.json`).

- [ ] Тести: `explodeRolls([8,3], 8, 3, rng→8,8,2)` → `[8,8,2]` (ланцюг вибухів, три додаткових); те саме з `cap 1` → `[8]`; `[3,4]` → `[]`; Sorcerous Burst (`dice 1, dieSides 8, exploding {max: {formula:'cha_mod'}}`, CHA +3, кидок 8 + rng 8,8,8) → 3 додаткових; без `exploding` — ті самі кидки (регресія). `deathSaveAdvantage`: учасник із прапорцем кидає двічі й бере більший (seed 4, 17 → 17); без прапорця — один кидок; `isEffectInSystem(flag deathSaveAdvantage, wfrp)` → false, у d20-композиції з deathsaves → true.
- [ ] Реалізація + i18n + `pnpm systems:index`.
- [ ] Commit `feat(spells): exploding spell dice; deathsaves advantage flag`.

### Task 9 (П5): Дані SRD

**Files:**
- Modify: `scripts/srd/overrides/{spells,spells-riders,monster-actions}.ts`, згенеровані `data/templates/srd-5.2/*.json` (`pnpm srd:build`)
- Test: `scripts/srd/__tests__/dice-p5-overrides.test.ts` (зразок — `filters-p4-overrides.test.ts`)

- [ ] **Спершу** `pnpm content:coverage --template srd-5.2` і `--template grim-d100` — записати «до» (FULL/PARTIAL/NONE по наборах) у нотатку для Task 10.
- [ ] Для кожного рядка прочитати `description` у JSON і вибрати найближче точне вираження (RAW 2024). Орієнтири:
  - **DICE_BONUS_ROLL:** Bless (`spells.ts:307`) — `flat: 2` → `roll: '+1d4'` (attackBonus, savingThrow); Bane — `roll: '-1d4'`; Guidance — `modifyStat checkBonus roll '+1d4'` (+ `skill` за текстом, якщо 2024 вимагає вибір — без `skill`, записати); Hex/Hunter's Mark — `flat: 3` → `roll: '+1d6'` з `perMark`; Divine Favor — `damageBonus roll '+1d4'` (weapon: `filter.kind` за наявним); Enlarge/Reduce — `roll '+1d4'` (Reduce — окрема гілка, якщо є); Bestow Curse — `roll '+1d8'` з `perMark: 'bestow-curse'`; Giggling Magic ×2 — за текстом (`modifyStat attackBonus roll '-1d6'` або що каже опис).
  - **DICE_PENALTY_ON_DAMAGE:** Ray of Enfeeblement (`spells.ts:915`) — `percent: -50` → `filter: { kind: 'all', ability: 'strength' }, roll: '-1d8'`.
  - **DAMAGE_REDUCTION_DICE:** Resistance (`spells.ts:786`) — `flag damageReduction { amount: '1d4', perTurn: 1, damageTypes: [...] }` (вибір типу — список із тексту як `damageChoice`, якщо інакше не виражається).
  - **HEAL_MAXIMIZE / DEATH_SAVE_ADVANTAGE:** Beacon of Hope — `healMaximize` + `deathSaveAdvantage` (тривалість як у наявному `saveAdvantage`).
  - **HP_MAX_REDUCTION:** Harm — `maxHpBoost { reduce, fromDamageDealt, amount: {percentOf:'eventDamage', value:100} }` після `dealDamage`; Vampire/Vampire Spawn Bite, Wight Life Drain, Succubus Draining Kiss (`monster-actions.ts`) — те саме (тривалість — до кінця бою; укуси — наближення «вся шкода», див. відхилення 8).
  - **EXPLODING_DICE:** Sorcerous Burst (`spells.ts:1047`) — `exploding: { max: { formula: 'cha_mod' } }` (модифікатор чаклунства — CHA, записати).
  - **CHECK_BONUS_FLAT:** Pass without Trace (`spells.ts:990`) — `skillProficiency` → `modifyStat { stat: 'checkBonus', skill: 'stealth', flat: 10 }`.
  - **TEMPLATE_SIZE_CAP:** Storm of Vengeance, Tsunami, Sphinx of Lore Mind-Rending Roar, Tarrasque Thunderous Bellow — `template.size` за текстом (≤ 300).
  - **PUSH_RANGE_LIMIT:** Repulsion Breath ×3 (bronze dragons) — `push.feet` за текстом (≤ 60).
- [ ] `pnpm srd:build`, `pnpm template validate srd-5.2`.
- [ ] Тести: читають згенерований JSON і валідують `SpellRowSchema`/`SpellEffectSchema`: Bless — два `roll: '+1d4'`; Bane — `-1d4`; Hex — `roll '+1d6'` + `perMark`; Ray of Enfeeblement — `ability: 'strength'`, `roll: '-1d8'`; Resistance — `damageReduction perTurn 1`; Beacon — `healMaximize`, `deathSaveAdvantage`; Harm/Wight — `reduce`, `fromDamageDealt`; Sorcerous Burst — `exploding.max`; Pass without Trace — `checkBonus stealth 10`; Storm of Vengeance — `size` > 120; Repulsion Breath — `feet` > 30. Регресія: Fireball/Grease без змін.
- [ ] Commit `feat(content): part 5 srd data (bonus dice, reduction, max hp, exploding, check bonus, caps)`.

### Task 10 (П5): Дані Grim, вердикти, метрика

**Files:**
- Modify: `data/templates/grim-d100/spells.json`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}`
- Test: `scripts/templates/grim-d100/__tests__/p5-grim.test.ts` (зразок — `p4-grim.test.ts`)

- [ ] Знайти рядки з формулою в описі: `grep -nE 'WPB|FB|IB|TB|SB|AgB|Willpower|Fellowship' data/templates/grim-d100/spells.json` (≈26 + варіанти «WP yards»). Для кожного: фіксоване середнє в `duration.rounds` (усіх ефектів), `targeting.range`, `maxTargets`, `template.size`, `zone.rounds` → формула з опису. Перетворення: ярди → фути `*3` (`range: {formula:'wp*3'}` для «WP yards»), хвилини → раунди `*10` (`{formula:'wpb*10'}`), години — `*600` з клемпом (`MAX_DURATION_ROUNDS`). Manual-рядки (`executionMode: 'manual'`) теж — дані правильні наперед. Зразок: Mantle Ward `"duration": {"rounds": 3}` → `{"rounds": {"formula": "wpb"}}`.
- [ ] **MAXW:** Soul Draw — після `dealDamage` додати `maxHpBoost { reduce: true, fromDamageDealt: true, amount: {percentOf:'eventDamage', value: 50} }`; Vital Siphon — за описом (той самий механізм, частка з тексту). «+1 SL до пулу» Soul Draw лишається (MC).
- [ ] Валідатор пака (`scripts/templates/grim-d100/validate.ts` через наявний тест/скрипт).
- [ ] Тести: Mantle Ward — `duration.rounds.formula === 'wpb'`; рядок з «WP yards» — `range.formula` містить `wp*3`; Soul Draw — `reduce`, `value: 50`; усі рядки пака проходять `SpellRowSchema`; регресія: рядки без формул у описі не змінені (порівняння з `git show HEAD:data/templates/grim-d100/spells.json` за списком slug).
- [ ] `verdicts.json`: прибрати закриті ключі (`DUR` ×4 — якщо опис покрито формулою, `MAXW` ×2, SRD-ключі з Task 9: `DICE_BONUS_ROLL`, `DICE_PENALTY_ON_DAMAGE`, `DAMAGE_REDUCTION_DICE`, `HEAL_MAXIMIZE`, `DEATH_SAVE_ADVANTAGE`, `HP_MAX_REDUCTION`, `EXPLODING_DICE`, `CHECK_BONUS_FLAT`, `TEMPLATE_SIZE_CAP`, `PUSH_RANGE_LIMIT`) лише там, де дані справді закривають; рядок без ключів → `FULL`. Те, що лишилось, — з причиною в «Left open».
- [ ] `pnpm content:coverage` «після» для обох шаблонів → розділ «Coverage after Part 5 (dice and formulas)» у `coverage-after.md` у форматі Ч4 (таблиця до/після, змінені рядки, «Left open»).
- [ ] Commit `feat(content): part 5 grim formulas (wpb durations, wp ranges), max wounds; verdicts`.

### Task 11 (П6): Документація й what's new — Ч4 і Ч5

Ч4 (`docs/superpowers/plans/2026-12-02-ability-coverage-p4-plan.md`, Task 11) документацію не отримала. Що Ч4 реально відвантажила — ledger `../dnd-tracker-filters/.superpowers/sdd/2026-12-02-ability-coverage-p4-plan/progress.md` і розділ «Coverage after Part 4» у `coverage-after.md` (SRD spells 103/130/107 → 106/127/107, monsterActions 93/66/0 → 116/43/0, Grim без змін; Constrict — `filter.sizes`, не `when`; Pseudodragon poisoned 99 → 600 раундів; Spirit Pyre тест не написано).

**Files:** `docs/architecture/abilities.md`, `docs/architecture/battle.md`, `docs/STATUS.md`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`

- [ ] `abilities.md` — два розділи після «Стани й контроль (Ч7b …)»:
  - «Умови й фільтри (Ч4 покриття здібностей)» — за пунктом Task 11 плану Ч4 (4 умови й контекст `rules`/`map`/`save`, без них — `false`; `conditionReadsSave` і зняття гейту; `targetHasTag` у системі без тегів = `false`; `participantSize` і порядок джерел; `vsCreatureTypes`, `disadvantage.consumeOn`; `STAGED_SAVE` через `tally`).
  - «Кубики й формули (Ч5 покриття здібностей)»: `expandDice` (кидок у `resolveAmount`, середнє в `resolveFlat`/summary/таргетингу); `durationRounds` (один раз на застосування, клемп); змінні систем (`AbilityModule.variables`, WFRP — `ws…fel`, `wsb…wpb, fb`); `roll` на `modifyStat`/`damageBonus` і `ModifierResult.rolls`; `checkBonus` (`skill`/`checkAbility`); `healMaximize`/`noHealing`; `maxHpBoost.reduce`/`fromDamageDealt` і `ActiveEffect.maxHpReduced` + `restoreMaxHp`; `damageReduction`; `deathSaveAdvantage` — прапорець модуля `deathsaves`.
- [ ] `battle.md` — розділи з тими ж назвами:
  - Ч4: матчер фільтра й 4 точки виклику, `GRAPPLED_BY_CASTER`, LOS для area/template, 422 `invalid_target`, `Outcome.save` і margin, `saveModeIf` → `SaveRollInput.advantage/disadvantage`, маркер `core:save-immunity:<spell>:<caster>` і `participantImmuneToSpell(casterId)`, `when` у `fireTrigger`, `magic.targetSize`.
  - Ч5: `CastTargeting` і входи `resolveTargeting` (castSpell, cast-targets, spell-pick, useSpellBookTargets), паритет сервер/UI (середнє); точки кидка бонусних кубиків і `bonusDice`; `damageReduction` у `applyResistance` (після %, до порогу), витрата в `applyDamageConsequences`, скидання в `advance-turn`; `exploding` у `build-state`; `fromDamageDealt` = `state.dealtTo[id]`.
- [ ] `STATUS.md` — два записи над 7b у форматі 7b:
  - «Епік «Покриття здібностей», частина 4 — умови й фільтри (`feat/ability-coverage-p4`, ../dnd-tracker-filters, 2026-12-02, НЕ змерджено, шаблони НЕ опубліковано)»: спека/план, опис (посилання на розділи вище), «Гейти» — відкладені власником (не запускались), «Приріст» (числа вище), «Відкрито» (з плану Ч4 Task 11 + ledger: unconscious від Sleep не прокидається від шкоди; розмір персонажа — лише фолбек; Draining Kiss — «charmed» будь-ким; Grim TB «не можуть увійти»; Cold Verdict/Soil Vigour/Elemental Exhale/Spirit Pyre; `saveResult` у зоні після успіху не спрацьовує; Constrict через `filter.sizes`; Pseudodragon poisoned 600 раундів; describe-golden і import-паттерни розміру — мінори).
  - «… частина 5 — кубики й формули (`feat/ability-coverage-p5`, ../dnd-tracker-dice, 2026-12-02, НЕ змерджено, шаблони НЕ опубліковано)»: спека/план, опис, «Гейти» (заповнює Task 12), «Приріст» (з Task 10), «Відкрито» (відхилення 5, 8, 11 цього плану; Lesser Restoration теж повертає max HP; `createTerrain.rounds` без формул; WFRP не кидає бонусні кубики; що ще знайдуть Task 9–10).
- [ ] What's new — два записи на початок `CORE_WHATS_NEW`, `audience: 'all'`: `2026-12-02-spell-filters` (фільтр цілей за розміром/станом/типом/видимістю, гілки за результатом сейву, імунітет після сейву, Sleep засинає поетапно) і `2026-12-02-dice-formulas` (Bless/Bane кидають 1d4 на кожен кидок, формули тривалості й дальності від характеристик Grim, зменшення max HP від Harm і укусів, Resistance, Beacon of Hope, Sorcerous Burst). `whatsNew.<id>.{title,body}` у `uk` і `en`.
- [ ] Commit `docs(p4,p5): abilities.md, battle.md, STATUS, what's new`.

### Task 12: Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`. Ратчети `system-imports`/`system-literals`/`i18n-exempt`/`cyrillic-comments` не ростуть; uk-бюджети маршрутів (`lib/i18n/test/route-budgets.ts`) — підняти лише на нові тексти, з поясненням у STATUS. Гілка включає Ч4 (гейти Ч4 теж уперше тут — падіння з тестів Ч4 лагодити тут же).
2. Падіння — виправлення Sonnet-агентом з точним списком тестів; повторно лише `pnpm test:related`.
3. Фінальне Opus-рев'ю гілки (Фокус рев'ю епіку + Review Focus цього плану + Review Focus Ч4); виправлення — Sonnet, без повторного рев'ю.
4. Дописати «Гейти» в записи STATUS Ч4 і Ч5; живий прогін (Bless 2 атаки, Harm + Greater Restoration, Resistance 2 удари за хід, Grim Mantle Ward з WPB, Sorcerous Burst) — лише за згодою власника; якщо не робився — так і записати.
5. Merge/push/публікація шаблонів — лише після «так» власника; при мерджі `git mv` spec і план Ч4 і Ч5 у `docs/archive/superpowers/`.
