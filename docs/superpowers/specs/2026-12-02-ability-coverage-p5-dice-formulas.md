# Епік «Покриття здібностей», Ч5 — кубики й формули в значеннях

План епіку: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Частина 5»). Глобальні обмеження й фокус рев'ю — звідти. Гілка `feat/ability-coverage-p5` від `feat/ability-coverage-p4` (Ч4 ще не змерджена).

## Стан до Ч5 (перевірено)

- `AmountSchema` (`schema/common.ts`) = `number ≥ 0 | DICE_RE-рядок | {formula} | {scale} | {spellRoll} | {percentOf,value}`; `FlatSchema` = `number | {formula} | {scale}`. Формула рахується `evaluateFormula` над `formulaContext(owner)` — лише змінні кастера, **кубиків у формулі немає**.
- Змінні: `CORE_VARIABLES` + `AbilityModule.variables` систем (`registry/system-variables.ts`). d20 дає `str_mod…cha_mod, prof`, morale — `morale`. **WFRP не реєструє жодної** — тому Grim-сіди тримають одне фіксоване середнє замість «WPB раундів», «WP ярдів».
- `DurationSchema.rounds` — ціле число; читається напряму в ~15 місцях (`registry/effects/{static,hp,control}.ts`, `spell/cast/{grant-cast,grant-spell,transform,summon-inline,anchored-zone,grant-ability,hit-rider,begin-sustain}.ts`, зона `duration.rounds`). Єдина трансформація — `cast/extension.ts` (`scaled`/`withDuration`).
- `targeting.range` 5–600, `template.size` 5–120, `maxTargets` 1–20 — числа; споживаються в `targeting/{resolve,picked,aim}.ts`, `cast/extension.ts`, `flows/spell-{flow,pick}.ts`, UI `SpellAimPanel`/`spell-preview`.
- `maxHpBoost` — лише додатний, постійний (без відкату). `push.feet` ≤ 30.
- Немає: кинутого бонусу до атаки/сейву (Bless), `damageReduction`, `healMaximize`, `deathSaveAdvantage`, `noHealing`, вибухових кубиків, бонусу до перевірки навички.
- `MULTI_DAMAGE_UPCAST` — 0 рядків у verdicts.json → **не робимо** (знято з обсягу Ч5).

## Що перевикористовуємо

- `resolveAmount`/`resolveFlat` (`engine/core/{amount,flat}.ts`), `evaluateFormula`, `rollDice`/`diceAverage` (`lib/utils/common/dice.ts`).
- `AbilityModule.variables` — точка, де система дає імена; ядро не знає назв.
- `ActiveEffect` + `removeEffects` — для тимчасового зменшення max HP (відкат при знятті).
- `modifyStat` (timed, `attackKind`/`saveAbility` фільтри), `damageBonus`, `flag`-ефекти, `resistance`-точка в конвеєрі шкоди.
- Редактор: `AmountField`/`FlatField` (`components/abilities/fields/`) — формульний режим уже є; `DurationField` і числові поля таргетингу отримують той самий режим, а не новий компонент.

## Що нове

### 1. Кубики у формулах
`evaluateFormula` лишається чистою арифметикою. Новий хелпер `expandDice(formula, rng | 'average')` замінює токени `NdM` (до змінних) на кидок або середнє. `resolveAmount({formula})` кидає (є `rng`); `resolveFlat`, оцінки сили, summary — середнє. Валідатор формули в Zod/редакторі приймає `NdM`. Старі формули без кубиків — без змін.

### 2. Формули в тривалості й таргетингу
- `DurationSchema.rounds: int | {formula}`; один хелпер `durationRounds(d, caster, rng)` (результат клемпиться в `1..MAX_DURATION_ROUNDS`). Усі місця читання переходять на нього (TS-тип змусить). Зона (`duration.rounds`) — те саме.
- `targeting.range`, `template.size`/`area`, `maxTargets` приймають `{formula}`; обчислюються **один раз при прицілюванні** з кастера (хелпер у `targeting/`, ним користуються сервер, `aim.ts`, `spell-pick.ts` і UI), клемп у межі схеми. Кидок у формулі розміру/цілей — середнє (UI має знати число до касту).
- Ліміти: `template.size` до 300, `push.feet` до 60.

### 3. Змінні WFRP (у `systems/wfrp`, не в ядрі)
`WFRP_ABILITY_MODULE.variables` з `participantChars`: характеристики `ws, bs, s, t, i, ag, dex, int, wp, fel` і бонуси (десятки) `wsb, bsb, sb, tb, ib, agb, dexb, intb, wpb, fb` — назви як у книзі (WPB, FB, IB…). Перевірка колізій уже є (`merge` кидає). d20-редактор їх не бачить (`variableNamesOf(composition)`).

### 4. Кинутий бонус (perRoll)
Опційне поле `roll: '^[+-]?\d+d\d+$'` на `modifyStat` (stat `attackBonus`/`savingThrow`/`checkBonus`) і на `damageBonus`. `collectModifiers` повертає такі бонуси окремим списком кубиків (не сумою); точка кидка (атака, сейв, перевірка, шкода) кидає кожен окремо через `rng` і пише кидок у лог. Bless `+1d4`, Bane `-1d4`, Ray of Enfeeblement `damageBonus roll -1d8` з `attackKind`-фільтром.

### 5. Max HP: зменшення
`maxHpBoost` отримує опційні `reduce?: true`, `fromDamageDealt?: true` (amount = шкода, яку цей каст завдав цій цілі; з `state.outcomes`/лічильника касту), `duration?`. Зменшення живе як `ActiveEffect` з дельтою max HP: max ≥ 1, поточні HP клемпляться до нового max (не нижче 0); `removeEffects` (Greater Restoration, кінець тривалості) повертає max, поточні не піднімає. Без `reduce` — поведінка як зараз.

### 6. Нові ефекти/прапорці (кожен: Zod + реєстр + редактор + i18n uk/en + `summary.ts`)
| Ефект | Поля | Точка |
|---|---|---|
| `damageReduction` | `amount: Amount`, `damageTypes?`, `perTurn?: 1` | конвеєр шкоди після опору; лічильник на ціль/хід |
| flag `healMaximize` | — | `heal`: кубики → максимум |
| flag `deathSaveAdvantage` | — | кидок смертельного сейву |
| flag `noHealing` | — | `heal`/реген пропускають ціль |
| `exploding` на шкоді заклинання | `{ max?: Flat }` | кидок шкоди: максимум грані → ще кубик, до `max` разів |
| `modifyStat` stat `checkBonus` | `skill?`/`ability?`, `flat` або `roll` | бойові перевірки навичок (stealth/hide, вирватися тощо) |

Ключі, яких система не має (d100), фільтрує `isEffectInSystem` у редакторі.

## Дані
- SRD overrides (`scripts/srd/overrides/*`): Bless, Bane, Resistance, Beacon of Hope, Harm, Sorcerous Burst, Ray of Enfeeblement, Pass without Trace, Storm of Vengeance та ін. TEMPLATE_SIZE_CAP, PUSH_RANGE_LIMIT, HP_MAX_REDUCTION, DICE_BONUS_ROLL.
- Grim (`data/templates/grim-d100/spells.json`): фіксовані середні в `duration.rounds`/`range`/`maxTargets` → формули там, де опис має WPB/FB/IB/WP (у т.ч. в manual-рядках — дані правильні наперед); MAXW (Soul Draw, Vital Siphon). Ярди → фути `*3`, хвилини → раунди `*10`.
- verdicts.json + `pnpm content:coverage` до/після. Шаблони не публікуються. Очікування: DUR знімає блокер, але більшість зі 133 Grim-рядків лишаються manual через інші ключі (NC, TM, MC) — це нормально.

## Тест-кейси
- Bless: дві атаки → два окремі 1d4 (детермінований seed), обидва в лозі; Bane віднімає.
- Формула тривалості `wpb` при WP 42 → 4 раунди; `wpb*10` — хвилини; d20-кастер з `wis_mod` теж працює.
- Формула з кубиком `1d4+wpb` — кидок у `resolveAmount`, середнє в summary.
- `range: {formula: 'wp*3'}` → один і той самий результат на сервері й у UI-прицілі; клемп 600.
- Від'ємний max HP: поточні HP не нижче 0, max ≥ 1; Greater Restoration повертає max; `fromDamageDealt` = фактична шкода.
- `damageReduction` 1d4 `perTurn` — лише перший удар за хід.
- Sorcerous Burst: максимум грані → додатковий кубик, ліміт `max`.
- Старі числові значення (duration/range/size/maxHpBoost) валідні й дають ті самі результати.
- d20-редактор не показує WFRP-змінні; WFRP-редактор не показує `deathSaveAdvantage`, якщо система його не має.
