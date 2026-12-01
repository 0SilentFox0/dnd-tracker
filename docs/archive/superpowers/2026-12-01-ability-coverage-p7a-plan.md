# Покриття здібностей Ч7a — стани й контроль. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають і `tsc` НЕ запускають** (рішення власника): пишуть тести, дозволено лише `pnpm exec eslint --fix <змінені файли>`. Один повний `pnpm test:run` + tsc + cycles + eslint по змінених папках наприкінці робить контролер (Task 11). Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю.

**Goal:** механіка станів 5e, яку дані SRD вже описують, але рушій не виконує: charm, що спадає від шкоди сторони кастера; frightened лише поки джерело видно; лічильник рятівок (Flesh to Stone, Contagion); фіксований DC втечі й утеча з `restrained`; зняття стану дією союзника; ліміти й перезарядка заклинань; правильний «до початку наступного ходу» для легендарних дій.

**Architecture:** нові поля — опційні на `applyCondition` (Zod) і на `ActiveEffect`; ядро переносить їх на ефект узагальненим патчем після `conditionSet.apply` (замість точкового `withEscapeDc`). Зняття «шкодою сторони джерела» — новий прохід `applyEventEnds` на початку `runAbilities` (там уже є центральний `applyUsageResets`), бо лише подія `damageTaken` знає `actorId`. Лічильник рятівок і втеча — у `systems/d20` (save-ends, grapple), дія «Звільнити союзника» — нова d20 core-дія. Ліміти заклинань — `casting.limits` (JSON-колонка, без міграції), лічильник `abilityUsage['spell:<id>']` через `usage.ts`, перезарядка — лінивий пул у `battleData.pools`, який кидає наявний `rechargePools`.

**Tech Stack:** TypeScript strict, Zod, Vitest, next-intl, TanStack Query.

**Spec:** `docs/archive/superpowers/2026-12-01-ability-coverage-p7a-conditions.md` — прочитати перед задачею (розділи «Рішення 7a», «Тест-кейси», «Дані»). Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Глобальні обмеження», «Що перевикористовуємо», «Фокус рев'ю»).

## Відхилення від spec (звірено з кодом)

1. **`endsOn` має лише `'allyHelp'`.** `ownAttack`/`ownCast`/`ownDamage` уже виражаються наявним механізмом: `grantAbility` + `endEffect match:'grant'` (`scripts/srd/overrides/grants.ts` `endsOnOwnAction`), і Sanctuary/Mislead вже ним користуються (`spells-utility.ts:742`, `:1142`; їхні вердикти PARTIAL — за іншими ключами: `ATTACK_REDIRECT_SAVE`, `ILLUSION_INFO`). Друга реалізація того самого не додається. Схема — `endsOn: z.array(z.enum(['allyHelp']))`, щоб `objectDestroyed` (Ч8) лягав у той самий масив.
2. **`allyHelp` = нова d20 core-дія `freeAlly`** (cost `action`, target `allyAdjacent` — значення вже підтримує `coreActionTargets`). Наявна `help` цілиться у **ворога** (`target: 'enemyAdjacent'`, дає перевагу проти нього) — інша семантика, не перевантажуємо.
3. **`breakOnDamage` лишається boolean; «сторона джерела» — сусіднє поле `breakOnDamageFrom: 'sourceSide'`** (має сенс лише з `breakOnDamage: true`). Причина: `!!e.breakOnDamage` читається в 4 місцях (`dropBreakOnDamage`, WFRP grapple/resolve-attack/miscast/direct-damage); union `true | 'sourceSide'` зробив би кожне з них хибним. Редактор — наявний toggle + select, що з'являється при увімкненому toggle.
4. **`saveEnds.tally.onFail` — лише стани, не довільні `SpellEffect[]`:** `onFail: { condition, rounds? }[]` (max 2; `rounds` відсутнє = до кінця бою, `permanent`). Обидва кейси даних (Flesh to Stone → petrified, Contagion → poisoned) — стани; довільні ефекти потребували б `ResolvedAbility`-контексту в кінці ходу, якого `rollEnds` не має. Пороги й `onFail` копіюються на `ActiveEffect.saveEnds.tally` у момент накладання, лічильник — `ActiveEffect.saveTally { s, f }` (відповідь на відкрите питання «де живе saveTally»).
5. **ACTION_COOLDOWN ×18 — це легендарні дії, не заклинання.** «Can't take this action again until the start of its next turn» конвертер зараз пише як `limits.perRound: 1` (`scripts/srd/convert/units.ts:~611`). `cooldownRounds: 1` теж не підходить: `cooldownLeft = lastRound + cd + 1 − round` блокує весь наступний раунд (використано в раунді 3 → доступно лише в раунді 5, а хід власника — у раунді 4). RAW-точне значення — **`perTurn: 1`**: лічильник `turn` скидається на `turnStart` власника (`run-abilities.ts` `applyUsageResets`). Тож дані — зміна конвертера на `perTurn: 1`; семантика `cooldownRounds` **не змінюється** (HOMM-дані на неї спираються).
6. **Ліміти заклинань — у `casting.limits`** (JSON-колонка `casting`, як `reactionOn` у Ч3), не новим полем `SpellDefinitionSchema` (окремі колонки → міграція). `recharge` — плоске `4 | 5 | 6` (як `AbilityPool.recharge` і `lib/schemas/units.ts`), не `{ min }`. У SRD немає заклинань, яким це потрібно (Recharge монстрів уже йде через пули грантів) — фіча для власного контенту, даних у Task 10 немає.
7. **Charmed (а) вже працює:** `resolveSpellTargets` для ворожого заклинання з єдиною обраною ціллю-чарівником повертає `fail('charmerHostile')` → `cast-targets.ts:132` кидає `invalid_target`. Лише регресійний тест.
8. **Frightened «видно»** — без чуттів (blindsight/truesight) носія: невидиме джерело не видно завжди. Чуття — локальна функція `senses` у `bonus-math.ts`; виносити її заради одного стану — поза обсягом (записати у STATUS «відкрито»).
9. **onFail і концентрація:** `onFail` накладається через `D20_CONDITION_SET.apply` на повному списку, але `rollEnds` повертає лише носія — якщо petrified носій концентрувався на ефекті на **інших** учасниках, ті ефекти лишаються до наступного зняття концентрації. Записати у STATUS «відкрито».

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`. Стани, втеча, нова дія — у `systems/d20`; ядро бачить лише загальні поля `ActiveEffect`/`applyCondition`.
- Кожне нове поле: Zod (опційне) + реєстр ефектів (`lib/utils/abilities/registry/effects/index.ts` fields + `describe`) + редактор через `FieldRenderer` + `summary` (`abilityRegistry.summary.effects.*`) + i18n `uk` і `en`.
- Нові поля JSONB лише опційні; старі рядки (`escapeDc: true`, `breakOnDamage: true`, `saveEnds` без `tally`, заклинання без `casting.limits`) валідні й поводяться як раніше — тест на кожне.
- Стан бою змінюється лише в пайплайні `runBattleMutation`; відповіді — дельти; `snapshot` разом із `snapshotHash` (пайплайн робить сам).
- Імпорти лише `@/…` (усередині `systems/d20` — як у сусідніх файлах); цикли — `pnpm cycles` (контролер); `lib/utils` не імпортує `lib/server`.
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; логіка — у хуках/чистих функціях.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена (ESLint). Тести в сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), серверні — `lib/server/battles/__tests__/mutations/fixtures.ts`.
- Дані — лише в джерелах шаблонів (`scripts/srd/overrides/*`, `scripts/srd/convert/*`), генеровані `data/templates/srd-5.2/*.json` — через `pnpm srd:build`. Публікація — лише після «так» власника.
- Агентам дозволено: `pnpm exec eslint --fix <файли>`, `pnpm srd:build` (Task 10). Не дозволено: `pnpm test*`, `tsc`, `pnpm lint`.

## Review Focus

1. **Старі рядки:** `escapeDc: true` дає DC кастера, `breakOnDamage: true` без `breakOnDamageFrom` знімається від будь-якої шкоди (включно з WFRP-шляхами `dropBreakOnDamage`), `saveEnds` без `tally` знімається з першого успіху, `repeatSave` на шкоду — як раніше — тести в Task 1, 3, 4, 5.
2. **`sourceSide`, коли джерела вже немає** (мертве/видалене з бою) — спадає від будь-якої шкоди з `actorId`; коли сторони змінились (чарівника самого зачарували) — порівнюються поточні `basicInfo.side`; шкода без `actorId` (пастка, рельєф) не знімає — тест у Task 3.
3. **Подвійний поріг:** `repeatSave` на шкоду (`rollEffectEnds`) і кінець ходу (`rollSaveEnds`) рахують в один `saveTally`; `onFail` накладається рівно один раз (ефект знято → повторний кидок неможливий) — тест у Task 4.
4. **Обхід ліміту заклинання:** DM `free` — без перевірки й без запису; `preview` — без запису; реакція-заклинання з вичерпаним лімітом не пропонується; повторний каст через API → 422 — тести в Task 8.
5. **Втеча з Constrict** (`grappled` + `restrained` від однієї здібності) знімає обидва; `grappled` від іншого джерела лишається; `restrained` без `escapeDc` (Hold Person-подібні) не робить дію `escape` доступною — тест у Task 5.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/abilities/schema/effects.ts` | `ApplyConditionSchema`: `saveEnds.tally`, `breakOnDamageFrom`, `escapeDc: true \| number`, `endsOn` |
| `types/battle.ts` | `ActiveEffect`: `breakOnDamageFrom`, `saveEnds.tally`, `saveTally`, `endsOn` |
| `lib/utils/battle/conditions/set.ts` | `ApplyConditionOptions.saveEnds` → `ActiveEffect['saveEnds']` |
| `lib/utils/abilities/registry/effects/state.ts` | `withEffectPatch` (заміна `withEscapeDc`), перенос полів на обидва шляхи `applyCondition` |
| `lib/utils/abilities/engine/effects/{timed-effects,hp}.ts` | `breakOnDamageFrom`/`endsOn` у `upsertTimedEffect`; `dropBreakOnDamage` пропускає `breakOnDamageFrom` |
| `lib/utils/abilities/engine/core/event-ends.ts` (new) | `applyEventEnds` — зняття `sourceSide` на `damageTaken` |
| `lib/utils/abilities/registry/effects/index.ts`, `components/abilities/fields/{SaveEndsField,EscapeDcField(new),FieldRenderer}.tsx`, `lib/utils/abilities/registry/fields.ts` | редактор + describe |
| `systems/d20/rules/saves/save-ends.ts`, `lib/utils/battle/saves/types.ts`, `lib/utils/battle/turn/end-turn-cleanup.ts` | лічильник рятівок, `round` у `rollEnds` |
| `systems/d20/rules/actions/{grapple,availability,run,keys,registry,schema}.ts`, `lib/api/battle-ops.ts` | втеча з restrained, `escapeDc` число, дія `freeAlly` |
| `lib/utils/battle/conditions/frightened.ts` (new), `lib/utils/battle/attack/bonus-math.ts`, `lib/utils/battle/grid/path.ts` | frightened лише поки джерело видно |
| `lib/utils/spells/model/schema.ts`, `lib/utils/battle/spell/limits.ts` (new), `lib/utils/abilities/engine/core/usage.ts` | ліміти заклинань |
| `lib/utils/battle/spell/resolve-source.ts`, `lib/server/battles/mutations/spell/cast-execute.ts`, `lib/utils/battle/reaction/{offers,execute}.ts` | серверний гейт/запис |
| `components/spells/form/fields/SpellLimitsFields.tsx` (new), `lib/hooks/battle/useSpellBook.ts`, `components/battle/wizards/SpellBook.tsx` | UI лімітів |
| `scripts/srd/convert/units.ts`, `scripts/srd/overrides/{spells,monster-actions}.ts` | дані |

---

### Task 1: Схема й перенос полів `applyCondition` → `ActiveEffect`

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`ApplyConditionSchema` ~423), `types/battle.ts` (`ActiveEffect` ~55–115), `lib/utils/battle/conditions/set.ts` (`ApplyConditionOptions.saveEnds`), `lib/utils/abilities/registry/effects/state.ts` (`applyConditionToTargets` ~49, `withEscapeDc` ~99, `applyCondition` ~108), `lib/utils/abilities/engine/effects/timed-effects.ts` (input ~15, build ~84), `lib/utils/abilities/engine/effects/hp.ts` (`dropBreakOnDamage`)
- Перевірити (не змінювати, якщо вже так): `systems/d20/rules/conditions/registry.ts:202,238` передає `opts.saveEnds` цілим об'єктом (тоді `tally` доїде сам).
- Test: `lib/utils/abilities/registry/__tests__/apply-condition-fields.test.ts`

**Interfaces (Produces):**
```ts
// schema/effects.ts
export const CONDITION_ENDS_ON = ['allyHelp'] as const;
const SaveTallySchema = z.object({
    successes: z.number().int().min(1).max(5),
    failures: z.number().int().min(1).max(5),
    onFail: z.array(z.object({
        condition: z.union([AnyConditionSchema, CustomConditionKeySchema]),
        rounds: z.number().int().min(1).max(MAX_DURATION_ROUNDS).optional(), // absent = until battle end
    })).max(2).optional(),
});
ApplyConditionSchema += {
    saveEnds: z.object({ ability: AbilityKeySchema, tally: SaveTallySchema.optional() }).optional(),
    breakOnDamageFrom: z.literal('sourceSide').optional(),
    escapeDc: z.union([z.literal(true), z.number().int().min(5).max(30)]).optional(),
    endsOn: z.array(z.enum(CONDITION_ENDS_ON)).min(1).max(1).optional(),
};
export type SaveTally = z.infer<typeof SaveTallySchema>;
// types/battle.ts — ActiveEffect
breakOnDamageFrom?: 'sourceSide';
saveEnds?: { ability: AbilityKey; dc: number; tally?: SaveTally };
saveTally?: { s: number; f: number };
endsOn?: ('allyHelp')[];
// state.ts
function withEffectPatch(p: BattleParticipant, timedKey: string, patch: Partial<ActiveEffect>): BattleParticipant
```

**Decisions:**
- `MAX_DURATION_ROUNDS`/`AnyConditionSchema` — імпорти вже є у `schema/effects.ts` або сусідніх (`DurationSchema` спирається на першу). `types/battle.ts` уже має `import type … from '@/lib/utils/abilities/schema'` — `SaveTally` додати туди (type-only, циклу не дає).
- `applyConditionToTargets` (стандартні/власні стани через `conditionSet.apply`): `saveEnds` передавати `{ ability, dc, ...(tally && { tally }) }`; після apply, якщо `!result.blocked`, один виклик `withEffectPatch(p, timedKey, patch)`, де `patch` = `escapeDc` (число → як є; `true` → `saveDc` кастера), `breakOnDamage: true` + `breakOnDamageFrom`, `endsOn` — лише визначені поля. Це наразі **виправляє і старий баг**: `breakOnDamage` на стандартних станах (charmed/frightened) раніше губився — бо `conditionSet.apply` його не отримує. Зафіксувати тестом.
- Механічний шлях (`each` + `upsertTimedEffect`): додати `breakOnDamageFrom`, `endsOn` у `TimedEffectInput` і в побудову ефекту (як `breakOnDamage` у `timed-effects.ts:84`).
- `escapeDc` у механічному шляху не застосовується (лише grappled/restrained — стандартні стани); `saveTally` не ініціалізувати при накладанні (відсутнє = `{s:0,f:0}`).
- `dropBreakOnDamage`: предикат `e.breakOnDamage === true && !e.breakOnDamageFrom`.
- Повторне накладання того ж ефекту (той самий `timedKey`) скидає `saveTally` — `withEffectPatch` пише `saveTally: undefined`, якщо `tally` є.

- [ ] Тести: `ApplyConditionSchema` приймає старий рядок `{condition:'grappled', escapeDc:true, breakOnDamage:true, saveEnds:{ability:'wisdom'}}` без змін; приймає `escapeDc: 14`, `breakOnDamageFrom:'sourceSide'`, `endsOn:['allyHelp']`, `saveEnds.tally {3,3, onFail:[{condition:'petrified'}]}`; відкидає `escapeDc: 3`, `endsOn:['ownAttack']`, `tally.successes: 0`, `onFail` з 3 елементів. `applyEffect` (d20 rules-фікстура) `charmed` + `breakOnDamage:true, breakOnDamageFrom:'sourceSide'` → на ефекті носія обидва поля; `grappled` + `escapeDc: 14` → `ActiveEffect.escapeDc === 14` (не DC кастера); `escapeDc: true` → DC кастера (регресія); `restrained` + `escapeDc: 13` → 13; `saveEnds.tally` → `ActiveEffect.saveEnds.tally` збережено, `dc` = DC кастера; механічний стан `skip_action` + `endsOn` → поле на ефекті; `dropBreakOnDamage` знімає `breakOnDamage:true`, НЕ знімає `breakOnDamage:true, breakOnDamageFrom:'sourceSide'`; імунний до стану носій (`conditionImmunity`) → патчу немає, жодних полів.
- [ ] Реалізація.
- [ ] Commit `feat(abilities): applyCondition tally, breakOnDamageFrom, numeric escapeDc, endsOn fields`.

### Task 2: Реєстр, describe, редактор, i18n для нових полів `applyCondition`

**Files:**
- Modify: `lib/utils/abilities/registry/effects/index.ts` (`applyCondition` fields ~270–305, describe ~306), `lib/utils/abilities/registry/fields.ts` (`FieldInput` + `'escapeDc'`), `components/abilities/fields/FieldRenderer.tsx` (case `'escapeDc'`), `components/abilities/fields/SaveEndsField.tsx`
- Create: `components/abilities/fields/EscapeDcField.tsx`
- Modify: `messages/{uk,en}/abilityEditor.json` (`fields.*`), `messages/{uk,en}/abilityRegistry.json` (`summary.effects.applyCondition` ~766, options)
- Test: `lib/utils/abilities/registry/__tests__/apply-condition-describe.test.ts`, `components/abilities/fields/__tests__/escape-dc-field.test.tsx`, `components/abilities/fields/__tests__/save-ends-field.test.tsx` (`// @vitest-environment happy-dom`)

**Decisions:**
- Поля реєстру `applyCondition` (порядок): після `breakOnDamage` — `{ name: 'breakOnDamageFrom', input: 'select', optional: true, options: [{value:'sourceSide'}], visibleWhen: v => v.breakOnDamage === true }`; `escapeDc` → `input: 'escapeDc'`, `visibleWhen: v => v.condition === 'grappled' || v.condition === 'restrained'`; `{ name: 'endsOn', input: 'multiselect', optional: true, options: CONDITION_ENDS_ON.map(value => ({ value })) }`.
- Зміна `breakOnDamage` на false у редакторі прибирає `breakOnDamageFrom` (у `onChange` `FieldRenderer` для `applyCondition` немає такої логіки — найпростіше: `visibleWhen` ховає поле, а `describe`/рушій ігнорують `breakOnDamageFrom` без `breakOnDamage`; окремого очищення не робити).
- `EscapeDcField` (`FieldProps<true | number | undefined>`): `SelectField` з опціями `none` / `caster` («DC кастера») / `fixed` («Фіксований DC») + `Input type=number` (5–30) при `fixed`; `caster` → `true`, `fixed` → число (за замовчуванням 12), `none` → `undefined`.
- `SaveEndsField`: після вибору характеристики — `Checkbox` «Лічильник (як Flesh to Stone)»; увімкнено → два числа `successes`/`failures` (за замовчуванням 3/3) і до двох рядків `onFail` (`SelectField` стану — опції як у полі `condition` реєстру: `conditionKeysAll()`, плюс число `rounds`, порожнє = до кінця бою). Вимкнено → `tally` прибирається. Зміна характеристики зберігає `tally`.
- `describe`: нові параметри сегмента `summary.effects.applyCondition`: `breakFrom: 'sourceSide' | 'any'` (лише при `breakOnDamage`), `escape: 'none' | 'caster' | 'fixed'` + `escapeDc`, `hasTally` + `successes`/`failures`, `hasOnFail` + `onFail` (список назв станів через `conditionKeySegment`, з'єднаний комою), `allyHelp: 'yes'|'no'`. Оновити ICU-рядок обома мовами: `, until damaged` → `{breakOnDamage, select, yes {{breakFrom, select, sourceSide {, until the source's side deals damage} other {, until damaged}}} other {}}`; `escape vs spell DC` → `{escape, select, caster {, escape vs spell DC} fixed {, escape DC {escapeDc}} other {}}`; `{hasTally, select, yes {, {successes} successes / {failures} failures{hasOnFail, select, yes { → {onFail}} other {}}} other {}}`; `{allyHelp, select, yes {, an adjacent ally can end it with an action} other {}}`. Українською — відповідні формулювання (кирилиця лише в JSON).
- i18n `abilityEditor.fields`: `breakOnDamageFrom`, `endsOn`, `escapeDcMode`, `escapeDcCaster`, `escapeDcFixed`, `saveTally`, `saveTallySuccesses`, `saveTallyFailures`, `saveTallyOnFail`, `saveTallyRounds`; `abilityRegistry.options.breakOnDamageFrom.sourceSide`, `abilityRegistry.options.endsOn.allyHelp` (точні шляхи опцій — як у сусідніх select/multiselect полях, див. `localizeField` у `components/abilities/fields/registry-labels.ts`). Змінити старий лейбл `fields.escapeDc` («проти DC заклинання (для захоплень)») на нейтральний «Втеча» / «Escape».

- [ ] Тести: describe старого рядка (`breakOnDamage:true`, `escapeDc:true`, `saveEnds` без tally) дає ті самі параметри сегмента, що й до змін (`breakFrom:'any'`, `escape:'caster'`, `hasTally:'no'`); `escapeDc:14` → `escape:'fixed', escapeDc:14`; tally з onFail petrified → `hasTally:'yes', hasOnFail:'yes'`; `endsOn:['allyHelp']` → `allyHelp:'yes'`. Поле `escapeDc` видиме для `restrained`, приховане для `charmed`; `breakOnDamageFrom` приховане при `breakOnDamage` false. `EscapeDcField`: вибір `caster` → `onChange(true)`, `fixed` + ввід 14 → `onChange(14)`, `none` → `onChange(undefined)`. `SaveEndsField`: увімкнути лічильник → `{ability, tally:{successes:3, failures:3}}`; вимкнути → без `tally`. Тест i18n-ключів (наявний механізм `lib/i18n/__tests__`) має пройти без змін ратчету.
- [ ] Реалізація + i18n обома мовами.
- [ ] Commit `feat(abilities-editor): editor and summary for condition tally, escape DC, break source, ally help`.

### Task 3: `sourceSide` — зняття стану шкодою сторони джерела

**Files:**
- Create: `lib/utils/abilities/engine/core/event-ends.ts`
- Modify: `lib/utils/abilities/engine/core/run-abilities.ts` (`runAbilities` ~352: `newState(applyUsageResets(...))`; `finishRun` — додати повідомлення), `messages/{uk,en}/battleLog.json`
- Test: `lib/utils/abilities/engine/core/__tests__/event-ends.test.ts`

**Interfaces (Produces):**
```ts
// event-ends.ts
export function applyEventEnds(
    ps: BattleParticipant[],
    event: AbilityEvent
): { participants: BattleParticipant[]; messages: LogLine[] };
```

**Decisions:**
- Реагує лише на `event.type === 'damageTaken'` з `actorId !== null` і `amount > 0`. Носій = `event.targetId`. Знімаються (через `removeEffects`) ефекти носія з `breakOnDamage === true && breakOnDamageFrom === 'sourceSide'`, для яких: `source` відсутнє **або** джерело не знайдене в `ps` **або** `actorId === source.participantId` **або** `actor.basicInfo.side === sourceP.basicInfo.side` (поточні сторони).
- `runAbilities`: `const ended = applyEventEnds(applyUsageResets(participants, event), event); const state = newState(ended.participants); state.messages.push(...ended.messages);`.
- Лог: `battleLog.effects.endedByDamage` `{ name, effect }` (`effectName(e)` з `lib/utils/battle/common/terms`).
- Шкода на глибині > 0 не емітить `damageTaken` (`emitAtDepth0`) — це наявна поведінка, не змінюємо; записати в abilities.md (контролер).

- [ ] Тести (`runAbilities` з подією `damageTaken`, учасники через `makeParticipant`): носій `charmed` від кастера A (сторона `ally` А), шкода від B зі сторони A → ефект знято, лог є; шкода від C з протилежної сторони → лишається; шкода від самого A → знято; `actorId: null` → лишається; `amount: 0` → лишається; джерело A відсутнє в `ps` → знято від будь-якого `actorId`; A змінив сторону (`basicInfo.side` інший), шкода від колишнього союзника A → лишається; старий ефект `breakOnDamage: true` без `From` не чіпається цим проходом (його знімає `applyRawDamage`). Інтеграційний (через `processAttack` або `applyFlowDamage` — як у наявних тестах `lib/utils/battle/common/__tests__`): атака союзника кастера по зачарованому → у підсумкових учасниках `charmed` немає.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): break-on-damage from the source's side`.

### Task 4: Лічильник рятівок (`saveTally`) у d20

**Files:**
- Modify: `systems/d20/rules/saves/save-ends.ts`, `lib/utils/battle/saves/types.ts` (`RuleSystemSaves.rollEnds`/`rollEffectEnds` + опційний `round?: number`), `lib/utils/battle/turn/end-turn-cleanup.ts` (передати `saves.round`), `lib/utils/abilities/registry/effects/end-effects.ts` (передати `ctx.round` у `rollEffectEnds`), `lib/utils/battle/saves/none.ts` (сигнатура; WFRP власного `rollEnds` не має — користується `none.ts`), `messages/{uk,en}/battleLog.json`
- Test: `systems/d20/rules/saves/__tests__/save-tally.test.ts`

**Interfaces:**
```ts
// lib/utils/battle/saves/types.ts
rollEnds(p, participants, rules, rng, round?: number): SaveEndsResult;
rollEffectEnds?(p, effectId, participants, rules, rng, round?: number): EffectEndsResult;
// save-ends.ts (internal)
function settleTally(current: BattleParticipant, e: ActiveEffect, success: boolean,
    participants: BattleParticipant[], rules: Ruleset, rng: () => number, round: number
): { participant: BattleParticipant; ended: boolean; messages: LogLine[] };
```

**Decisions:**
- Без `e.saveEnds.tally` — поведінка байт-у-байт як зараз (успіх → зняти).
- З `tally`: `s/f` = `e.saveTally ?? {s:0,f:0}`; успіх → `s+1`, провал → `f+1`. `s >= successes` → `removeEffects` (лог `battleLog.saves.tallyFreed`). `f >= failures` → `removeEffects` + кожен `onFail` через `D20_CONDITION_SET.apply(replaceParticipant(participants, current), id, { key: condition, rounds: rounds ?? PERMANENT_ROUNDS, permanent: rounds === undefined, source: e.source, sourceName: effectName(e), timedKey: \`${e.abilityKey ?? e.id}:fail\`, round, rules, rng })`, носія взяти з результату (лог `battleLog.saves.tallyFailed` + повідомлення apply). Інакше — оновити `saveTally` на ефекті, лог `battleLog.saves.tallyProgress { head, effect, s, f, successes, failures }` (рядок виду «2/3 успіхи, 1/3 провали»). Рядки `freed`/`kept` для tally-ефектів не друкувати (замінюються tally-рядками).
- `round` відсутній → `e.appliedAt.round`.
- `rollEffectEnds` (repeat save на шкоду) використовує той самий `settleTally` — лічильник спільний; `success` у результаті = чи знято ефект (`ended && success`), щоб `end-effects.ts` поводився як раніше.
- Легендарна стійкість (`resolveSave`) — до tally: перетворений на успіх кидок рахується як успіх.
- `SaveEndsEntry.success` лишається результатом кидка (не фактом зняття) — WFRP/хуки читають саме це.

- [ ] Тести: ефект `restrained` з `tally {3,3, onFail:[{condition:'petrified'}]}`: один успіх → ефект лишається, `saveTally {s:1,f:0}`, лог прогресу; три успіхи (3 виклики `rollSaveEnds` з фіксованим `rng`) → ефект знято, petrified немає; три провали → `restrained` знято, `petrified` є, `permanent: true`, `source` = джерело початкового ефекту; `onFail` з `rounds: 10` → ефект petrified на 10 раундів; суміш 2 успіхи + 2 провали → обидва лічильники, ефект лишається; без `tally` один успіх знімає (регресія); `rollEffectEnds` двічі провал + `rollSaveEnds` один провал → третій провал спрацьовує `onFail` рівно один раз (Review Focus 3); імунітет до petrified (`conditionImmunity`) → restrained знято, petrified не накладено, бій не падає.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(d20): save tally with on-fail conditions`.

### Task 5: Втеча — фіксований DC і `restrained`

**Files:**
- Modify: `systems/d20/rules/actions/grapple.ts` (`runEscape` ~384), `systems/d20/rules/actions/availability.ts` (~106), `lib/utils/battle/actions/reasons.ts` (`notGrappled` → лишити ключ, текст змінити), `messages/{uk,en}/battleActions.json` (`notGrappled`), `messages/{uk,en}/battle.json` (`descriptions.escape`)
- Test: `systems/d20/rules/actions/__tests__/escape-restrained.test.ts`

**Interfaces (Produces):**
```ts
// grapple.ts
export function escapableEffect(actor: BattleParticipant): ActiveEffect | undefined;
```

**Decisions:**
- `escapableEffect`: перший ефект носія `type === 'condition'` з `effects[0].type === 'grappled'`; якщо немає — перший з `effects[0].type === 'restrained' && e.escapeDc !== undefined`.
- `availability.ts`: `key === 'escape' && !escapableEffect(actor)` → `notGrappled` (текст: «Вас ніщо не тримає» / «Nothing holds you»).
- `runEscape`: ціль втечі = `escapableEffect(actor)`. `grappled` — поточна логіка (DC з `escapeDc`, інакше contest/DC грапплера). `restrained` — завжди `escapeAgainstDc` з `e.escapeDc`. Успіх знімає: ефект-ціль; для `grappled` — як зараз усі `grappled` того ж джерела; **плюс** `restrained` того ж `source.participantId`, у якого `abilityKey` має той самий префікс здібності, що й ефект-ціль (`abilityKey.split('#')[0]`; ключі мають вигляд `${ability.key}#${idx}@${owner}`) — Constrict/Whelm знімаються разом.
- `escapeDc` — уже число на `ActiveEffect` (Task 1 пише 14 або DC кастера), гілок за `true` тут немає.

- [ ] Тести: `grappled` з `escapeDc: 14`, кастер з DC 17 → перевірка проти 14 (лог `contestDc` має `dc: 14`); Web: лише `restrained` з `escapeDc: 13` → дія `escape` доступна, успіх знімає restrained; `restrained` без `escapeDc` → `validateCoreAction('escape')` повертає `notGrappled`; Constrict: `grappled` + `restrained` від тієї ж здібності (ключі `ab#1@x`, `ab#2@x`) → успіх знімає обидва; `grappled` від іншого джерела лишається; провал — нічого не знято; старий `grappled` без `escapeDc` (звичайний grapple) — контест як раніше (регресія).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(d20): escape against fixed DC and from restrained`.

### Task 6: Дія `freeAlly` (зняття стану `endsOn: allyHelp`)

**Files:**
- Modify: `systems/d20/rules/actions/{keys,registry,schema,availability,run}.ts`, `lib/api/battle-ops.ts` (`CoreActionBody` — у гілку з `targetId`), `lib/utils/battle/actions/reasons.ts` (+ `noBoundAlly`), `components/battle/turn/CoreActionsDialog.tsx` (лише якщо там мапа іконок/порядку за ключами — TS підкаже), `messages/{uk,en}/battleCommon.json` (`coreActions.freeAlly`), `messages/{uk,en}/battle.json` (`descriptions.freeAlly`), `messages/{uk,en}/battleActions.json` (`core.freeAlly`, `noBoundAlly`)
- Test: `systems/d20/rules/actions/__tests__/free-ally.test.ts`

**Interfaces (Produces):**
```ts
// keys.ts: CORE_ACTION_KEYS += 'freeAlly'
// registry.ts: freeAlly: { cost: 'action', target: 'allyAdjacent' }
// schema.ts: z.enum(['help', 'grapple', 'freeAlly']) у гілці з targetId
// availability.ts
const boundByAllyHelp = (p: BattleParticipant) =>
    p.battleData.activeEffects.some((e) => e.endsOn?.includes('allyHelp'));
```

**Decisions:**
- `coreActionTargets('freeAlly', …)` = наявний фільтр `allyAdjacent` + `boundByAllyHelp`. Найпростіше — у `validateCoreAction`: для `freeAlly` після загальної перевірки цілей додатково `if (targetId && !boundByAllyHelp(target)) return actionReason('noBoundAlly')`, а для `targetId === undefined` — `targets.some(boundByAllyHelp)`; `coreActionTargets` для `freeAlly` фільтрує `boundByAllyHelp`, щоб UI показував лише релевантних союзників.
- `run.ts` `case 'freeAlly'`: `spendAction` як у `help`; `removeEffects(target, e => !!e.endsOn?.includes('allyHelp'))`; лог `battleActions.core.freeAlly { name, target, effects }` (`effects` — назви знятих ефектів через `effectName`, з'єднані комою).
- Ворог чи далекий союзник → наявні `noAdjacentAlly` (422 через `reject`). Поза мапою — як інші `allyAdjacent`-дії (усі вважаються суміжними).
- WFRP цієї дії не отримує (core-дії — d20-реєстр); поле `endsOn` у WFRP-кампанії інертне — записати в abilities.md (контролер).

- [ ] Тести: союзник поруч зі станом `unconscious` `endsOn:['allyHelp']` → `freeAlly` знімає стан, дія витрачена, лог; союзник за 10 ft (на мапі) → `noAdjacentAlly`; ворог із таким станом → `noAdjacentAlly`; союзник без `endsOn` → `noBoundAlly`; дія вже витрачена → `actionUsed`; `coreActionTargets('freeAlly')` повертає лише союзників зі станом; `coreActionSchema` приймає `{action:'freeAlly', participantId, targetId}` і відкидає без `targetId`.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(d20): free-ally action ends ally-help conditions`.

### Task 7: Frightened лише поки джерело видно; регресії charmed/deafened

**Files:**
- Create: `lib/utils/battle/conditions/frightened.ts`
- Modify: `lib/utils/battle/attack/bonus-math.ts` (~177 `frightenedLabels`), `lib/utils/battle/grid/path.ts` (`frightenedBlocksMove` ~358), `systems/d20/rules/conditions/registry.ts` (~45 — однорядковий коментар біля `deafened`: `// no engine check needs hearing yet`)
- Test: `lib/utils/battle/conditions/__tests__/frightened-sight.test.ts`, `lib/utils/battle/spell/targeting/__tests__/charmed-target.test.ts` (регресія; якщо подібний тест уже є — дописати кейс туди)

**Interfaces (Produces):**
```ts
// frightened.ts
export function seesFrightSource(
    map: BattleMapConfig | null | undefined,
    bearer: BattleParticipant,
    source: BattleParticipant
): boolean;
// = isActive(source) && !hasCondition(bearer, 'blinded') && !hasCondition(source, 'invisible')
//   && !isObscured(map, source) && wallsAllowSight(map, bearer, source)
```

**Decisions:**
- `bonus-math.ts`: гілка `e.source` → `p.basicInfo.id === e.source.participantId && seesFrightSource(opts.map, attacker, p)`; гілка без `source` — без змін (будь-який активний ворог). `opts.map` у цій функції вже є.
- `frightenedBlocksMove`: у `participants.some(...)` додати `seesFrightSource(map, mover, p)`.
- Імпорти: `hasCondition`/`isObscured`/`wallsAllowSight`/`isActive` — наявні модулі; перевірити, що `conditions/frightened.ts` → `grid/sight.ts` → `modes/engine` не утворює циклу з `conditions/query` (якщо утворює — покласти функцію в `lib/utils/battle/grid/sight.ts`).
- Charmed: коду не змінювати (див. «Відхилення» п.7).

- [ ] Тести (frightened): джерело активне, видно → перешкода атакам (`frightenedLabels` непорожні — через публічну функцію `bonus-math.ts`, як у наявних тестах `lib/utils/battle/attack/__tests__`); джерело `invisible` → без перешкоди; стіна між носієм і джерелом (мапа з `walls`, як у тестах `grid/sight`) → без перешкоди; джерело в `obscured`-клітинці → без перешкоди; носій `blinded` → без перешкоди; без мапи + видиме джерело → перешкода (регресія); рух ближче до видимого джерела → `frightenedBlocksMove === true`; до невидимого → `false`. Charmed: `resolveSpellTargets` для ворожого single-target заклинання з `chosenIds = [чарівник]` → `ok: false` з `charmerHostile`; area-заклинання з чарівником серед цілей → чарівника відфільтровано (регресія); `assertAttackAllowed` по чарівнику → `BattleRuleError` (регресія, якщо ще не покрито).
- [ ] Реалізація.
- [ ] Commit `feat(battle): frightened applies only while the source is seen`.

### Task 8: Ліміти заклинань — схема, чисті хелпери, серверний гейт

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (`SpellCastingTimeSchema` ~68), `lib/utils/abilities/engine/core/usage.ts` (сигнатури), `lib/utils/battle/spell/resolve-source.ts` (гейт), `lib/server/battles/mutations/spell/cast-execute.ts` (`finalizeCast` — запис), `lib/utils/battle/reaction/offers.ts` (фільтр spell-оферів), `lib/utils/battle/reaction/execute.ts` (запис для інлайн-касту реакції), `lib/constants/api-errors.ts`, `messages/{uk,en}/errors.json`
- Create: `lib/utils/battle/spell/limits.ts`
- Test: `lib/utils/battle/spell/__tests__/limits.test.ts`, `lib/server/battles/__tests__/mutations/spell-limits.test.ts`

**Interfaces (Produces):**
```ts
// spells/model/schema.ts
export const SpellLimitsSchema = z.object({
    perTurn: z.number().int().min(1).max(10).optional(),
    perRound: z.number().int().min(1).max(10).optional(),
    perBattle: z.number().int().min(1).max(20).optional(),
    cooldownRounds: z.number().int().min(1).max(10).optional(),
    recharge: z.union([z.literal(4), z.literal(5), z.literal(6)]).optional(),
});
SpellCastingTimeSchema += { limits: SpellLimitsSchema.optional() };
export type SpellLimits = z.infer<typeof SpellLimitsSchema>;
// usage.ts — widen params (no behaviour change)
type LimitedUse = Pick<ResolvedAbility, 'key' | 'limits'>;
cooldownLeft(p, ability: LimitedUse, round); poolAffordable(p, ability: LimitedUse);
withinCountLimits(p, ability: LimitedUse); withinLimits(p, ability: LimitedUse, round);
// battle/spell/limits.ts
export const spellUsageKey = (spellId: string) => `spell:${spellId}`;
export type SpellLimitBlock =
    | { reason: 'recharge'; min: 4 | 5 | 6 }
    | { reason: 'untilTurn' }
    | { reason: 'exhausted' }
    | { reason: 'cooldown'; rounds: number };
export function spellLimitBlock(caster: BattleParticipant, spellId: string,
    limits: SpellLimits | undefined, round: number): SpellLimitBlock | null;
export function recordSpellUse(caster: BattleParticipant, spellId: string,
    limits: SpellLimits | undefined, round: number, label: string): BattleParticipant;
export function spellLimitError(block: SpellLimitBlock): BattleRuleError;
```

**Decisions:**
- `spellLimitBlock` порядок: `recharge` і `poolLeft(caster, key) === 0` → `recharge`; `perTurn` вичерпано (`usage.turn >= perTurn`) → `untilTurn`; інші лічильники (через `withinCountLimits(caster, { key, limits: { perRound, perBattle } })`) → `exhausted`; `cooldownLeft(caster, { key, limits: { cooldownRounds } }, round) > 0` → `cooldown`. Без `limits` → `null`. Передавати в `usage.ts` явні об'єкти без `recharge` (поле не входить у `Limits`).
- `recordSpellUse`: без `limits` → `caster` без змін; інакше `recordUse(caster, key, round)` (без `pool`-аргументу — інакше лічильник подвоїться, бо ключ пулу = ключ використання); якщо `recharge` і `pools[key]` відсутній — додати `pools[key] = { label, max: 1, rest: null, recharge }`. Перезарядку на `turnStart` власника робить наявний `rechargePools` (`turn/turn-start.ts:82`) — **не змінювати, не копіювати**; він скидає `usage.battle` у 0 при кидку ≥ `recharge` і пише лог `battleLog.turn.recharged` з `pool.label`. `perBattle` разом із `recharge` — перезарядка скидає і його (задокументувати; редактор у Task 9 ховає `perBattle` при `recharge`).
- `spellLimitError`: `recharge` → `new BattleRuleError('ability_limit', API_ERRORS.SPELL_RECHARGING, { min })`; `untilTurn` → `SPELL_UNTIL_NEXT_TURN`; `exhausted` → `BATTLE_USES_EXHAUSTED`; `cooldown` → `ABILITY_COOLDOWN { rounds }`. Нові ключі `errors.spellRecharging` («Перезаряджається (Recharge {min}–6)»), `errors.spellUntilNextTurn` («Знову — з початку вашого наступного ходу»).
- Гейт: у `resolveSpellSource` наприкінці, якщо `!free`: `const block = spellLimitBlock(caster, data.spellId, spell.definition.casting?.limits, ctx.scene.round); if (block) throw spellLimitError(block);` (перевірити назву поля визначення на `CastableSpell`).
- Запис: у `finalizeCast` після `fizzleResult`-гілки, там, де списуються слот/грант (`grant`/`spendLegendaryCast`), якщо `!plan.source.free` і не preview (preview до `finalizeCast` не доходить — перевірити в `spell-mutation.ts`; якщо доходить — умова `!ctx.data.preview`/відповідне поле): `updateParticipant(order, caster.basicInfo.id, p => recordSpellUse(p, spell.id, definition.casting?.limits, ctx.scene.round, spell.name))`. Довгий каст (`beginLongCast`) — запис на завершенні (той самий `finalizeCast`).
- Реакції: в `offers.ts` spell-опції відкидати, якщо `spellLimitBlock(...) !== null`; у `execute.ts` після інлайн-касту — `recordSpellUse`.

- [ ] Тести (`limits.test.ts`): без `limits` → `null`, `recordSpellUse` повертає той самий об'єкт; `recharge: 5` → після запису `recharge {min:5}`, пул створено `{max:1, recharge:5}`; `rechargePools` через `startOfTurn` (або експортований шлях, яким тестує `turn-start`) з `rng` → 5 → знову доступне, лог `recharged`; кидок 4 → лишається заблокованим; `perTurn: 1` → після запису `untilTurn`; після `resetUsage(p,'turn')` (подія `turnStart` власника) → доступне; `cooldownRounds: 1`, запис у раунді 3 → `cooldown {rounds:1}` у раунді 4, `null` у раунді 5 (фіксує наявну семантику); `perBattle: 1` → `exhausted`. Старий рядок `SpellDefinitionSchema` без `casting.limits` валідний; `casting.limits {recharge: 7}` відкидається. Сервер (`spell-limits.test.ts`, фікстури мутацій як у наявних `spell-mutation` тестах): каст заклинання з `recharge: 5` → успіх; повторний каст → 422 `errors.spellRecharging`; DM `free: true` → успіх і без запису (`abilityUsage['spell:<id>']` відсутній); preview → без запису; реакція-заклинання з вичерпаним `perTurn` не з'являється в `reactionOffers` (Review Focus 4).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): spell limits and recharge (casting.limits)`.

### Task 9: Ліміти заклинань — редактор і стан у книзі заклинань

**Files:**
- Create: `components/spells/form/fields/SpellLimitsFields.tsx`
- Modify: `components/spells/form/fields/SpellFormBasicFields.tsx` (розмістити під полями `casting`), `lib/hooks/battle/useSpellBook.ts` (~51 `view`, ~294), `components/battle/wizards/SpellBook.tsx` (~113 `disabled`), `messages/{uk,en}/spellEditor.json`, `messages/{uk,en}/battle.json` (або namespace, з якого `SpellBook` бере `tw` — перевірити)
- Test: `lib/hooks/battle/__tests__/spell-limit-view.test.ts` (чиста функція), `components/spells/form/fields/__tests__/spell-limits-fields.test.tsx` (`// @vitest-environment happy-dom`)

**Interfaces:**
```ts
// lib/utils/battle/spell/limits.ts (Task 8) + new pure helper here:
export function spellLimitLine(block: SpellLimitBlock): LogLine;
// textRef('battle.spellBook.limit.<reason>', { min?, rounds? })
// useSpellBook view:
limitBlock(s: BookSpell): LogLine | null;
```

**Decisions:**
- `SpellLimitsFields`: блок «Обмеження використання» (згорнутий за замовчуванням, як інші необов'язкові блоки форми): `NumberField`-и `perTurn`, `perRound`, `perBattle` (прихований при `recharge`), `cooldownRounds` — через `FieldRenderer` з уже локалізованими `LocalizedFieldMeta` (як `LimitsSection`), і `SelectField` «Перезарядка» з опціями `—`/`4–6`/`5–6`/`6`. Порожні значення прибираються; порожній об'єкт `limits` прибирається з `casting`.
- `view.limitBlock(s)`: `spellLimitBlock(caster, s.id, s.casting?.limits, battle.currentRound)` → `spellLimitLine` або `null`. `SpellBook`: `disabled` += `!!view.limitBlock(selected)`; під кнопкою — рядок причини (`useText` рендерить `LogLine`) у стилі наявних підказок (`text-xs text-muted-foreground`).
- i18n: `spellEditor.limits.{title,perTurn,perRound,perBattle,cooldownRounds,recharge,rechargeNone}`; `battle.spellBook.limit.{recharge,untilTurn,exhausted,cooldown}` — «Перезарядка {min}–6», «Знову з початку вашого ходу», «Використання вичерпано», «Перезарядка: ще {rounds} р.».

- [ ] Тести: `spellLimitLine` для кожної причини дає очікуваний ключ і параметри; `limitBlock` для заклинання без `limits` → `null`; з використаним `recharge` → рядок `recharge`. `SpellLimitsFields`: ввід `perTurn 1` → `onChange({ ...casting, limits: { perTurn: 1 } })`; вибір перезарядки `5–6` ховає `perBattle`; очищення всіх полів прибирає `limits`.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells-ui): spell limits editor and spellbook availability`.

### Task 10: Дані — джерела шаблонів SRD

**Files:**
- Modify: `scripts/srd/convert/units.ts` (~611), `scripts/srd/overrides/spells.ts` (Charm Person ~1712, Animal Friendship ~1705, + Charm Monster, Flesh to Stone, Contagion, Web ~500, Entangle ~512, Black Tentacles ~1530, Ensnaring Strike), `scripts/srd/overrides/monster-actions.ts` (`cond`/`grapple` helpers ~20–40, Constrict ~218–227, Quick Grapple ~217, Vortex, Whelm, Erinyes Entangling Rope, Incubus Nightmare ~230); згенеровані `data/templates/srd-5.2/{spells,units}.json` (+ `i18n/uk.json`, якщо змінюється) через `pnpm srd:build`
- Test: `scripts/srd/__tests__/conditions-overrides.test.ts`

**Decisions:**
- **ACTION_COOLDOWN ×18:** у конвертері регекс `can't take this action again until the start of its next turn` → `{ perTurn: 1 }` замість `{ perRound: 1 }` (див. «Відхилення» п.5). Перевірити, що legendary-мутація (`legendary-mutation.ts` `withinCountLimits`) і спелл-шлях (`resolve-source.ts` `withinCountLimits(legendaryAbility)`) читають `perTurn` — так, через `usage.turn`.
- **Charm Person / Charm Monster / Animal Friendship:** `spellEffects: [{ kind: 'applyCondition', condition: 'charmed', duration: <як зараз у spells.json: 600 / 600 / 14400>, breakOnDamage: true, breakOnDamageFrom: 'sourceSide' }]`; `targeting` наявних оверрайдів не губити (перевірити, чи оверрайд `spellEffects` замінює масив цілком — так у сусідніх записах). Charm Monster — новий запис (є лише в згенерованому JSON).
- **Flesh to Stone:** `[{ kind: 'applyCondition', condition: 'restrained', duration: rounds(SPELL_DURATION), saveEnds: { ability: 'constitution', tally: { successes: 3, failures: 3, onFail: [{ condition: 'petrified' }] } } }]`.
- **Contagion:** `[strike('necrotic') /* як зараз */, { kind: 'applyCondition', condition: 'poisoned', duration: rounds(SPELL_DURATION), saveEnds: { ability: 'constitution', tally: { successes: 3, failures: 3, onFail: [{ condition: 'poisoned' }] } } }]` (вибір характеристики з перешкодою — поза обсягом, вердикт контролер вирішить).
- **escapeDc числом:** у `monster-actions.ts` додати `const grappleDc = (dc: number): SpellEffect => ({ ...cond('grappled'), escapeDc: dc })`; DC брати з `description` кожного рядка `data/templates/srd-5.2/spells.json` («escape DC N»): Constrict ×6 (behir, couatl, marilith, salamander, constrictor-snake, giant-constrictor-snake), bugbear-stalker Quick Grapple, invisible-stalker Vortex, water-elemental Whelm. `restrain` у Constrict/Whelm лишається (знімається разом із grapple, Task 5).
- **Erinyes Entangling Rope:** `restrained` + `escapeDc: <DC з тексту>` (вердикт лишається PARTIAL — знищення мотузки = Ч8).
- **Web / Entangle / Black Tentacles / Ensnaring Strike:** стану `restrained` (і в `spellEffects`, і в zone-тригерах `saveRestrained`, якщо вони будують окремий ефект) додати `escapeDc: true` (DC кастера; RAW — перевірка Athletics проти DC заклинання).
- **Incubus Nightmare:** до наявного `strike('psychic')` додати `{ kind: 'applyCondition', condition: 'unconscious', duration: rounds(600), breakOnDamage: true, endsOn: ['allyHelp'] }`. Гілку «лише якщо HP ≤ 20» — якщо в `SpellEffect` є умова на стан цілі з Ч4 (перевірити `lib/utils/spells/model/schema.ts`/`conditions.ts` на поле умови ефекту), застосувати; інакше лишити без гілки й записати у звіт задачі (вердикт PARTIAL `EFFECT_BRANCH_BY_TARGET_STATE`).
- **Fear / Dreadful Glare / Horrific Visage:** даних не змінювати — `applyCondition frightened` уже є, джерело ставить рушій (`effectSource`); тест лише перевіряє наявність.
- Horned Devil Infernal Tail — **не змінювати** (стан тут — DoT, а `endsOn` лише на `applyCondition`; записати у звіт).
- `pnpm srd:build`, потім валідатор шаблону, яким користувались Ч3/Ч6 (дивись `package.json`, напр. `pnpm template validate srd-5.2`); агент може їх запускати (це не тести).

- [ ] Тести (`conditions-overrides.test.ts`, читають згенеровані JSON): 18 легендарних здібностей з текстом «can't take this action again until the start of its next turn» мають `limits.perTurn === 1` і не мають `perRound`; Charm Person/Monster/Animal Friendship — `breakOnDamageFrom: 'sourceSide'`; Flesh to Stone — `tally.onFail[0].condition === 'petrified'`; Contagion — `tally` 3/3; Constrict constrictor-snake — `escapeDc` число (не `true`); Web/Entangle — `restrained` з `escapeDc: true`; Nightmare — `endsOn: ['allyHelp']`; Fear/Dreadful Glare/Horrific Visage — є `applyCondition frightened`; кожен змінений `spellEffects` проходить `SpellEffectSchema` (або валідатор, яким користуються інші `scripts/srd/__tests__`).
- [ ] Дані + `srd:build`.
- [ ] Commit `feat(content): part 7a condition data (charm, tally, escape DC, ally help, legendary perTurn)`.

---

### Task 11: Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm exec eslint --fix` по змінених папках (`lib/utils/abilities`, `lib/utils/battle/{conditions,attack,grid,spell,reaction,saves,turn}`, `lib/server/battles/mutations/spell`, `lib/hooks/battle`, `components/abilities/fields`, `components/spells/form`, `components/battle/{wizards,turn}`, `systems/d20/rules`, `scripts/srd`). Ратчети `system-imports`/`system-literals`/`i18n-exempt`/`cyrillic-comments` не ростуть.
2. Падіння — виправлення через Sonnet-агента з точним списком тестів; повторно лише `pnpm test:related`.
3. Фінальне Opus-рев'ю всієї гілки (фокус епіку + Review Focus цього плану + «Відхилення від spec»); виправлення — Sonnet, без повторного рев'ю.
4. `verdicts.json` + `pnpm content:coverage` до/після (`coverage-after.md`, розділ «Coverage after Part 7a»). Очікувані вердикти: Charm Person/Monster/Animal Friendship → FULL; Flesh to Stone/Contagion → FULL або PARTIAL (Contagion — вибір характеристики); Constrict ×6/Quick Grapple/Vortex → прибрати `ESCAPE_DC_CUSTOM`/`ESCAPE_RESTRAINED` (лишаються `TARGET_SIZE_FILTER` тощо); Web/Entangle → прибрати `ESCAPE_RESTRAINED`; 18 ACTION_COOLDOWN → прибрати ключ; Fear/Dreadful Glare/Horrific Visage → прибрати `FEAR_INCOMPLETE`; Nightmare → прибрати `CONDITION_ENDS_ON_ALLY_ACTION`; Cacophony лишається FULL.
5. Документація (контролер):
   - `docs/architecture/abilities.md`: розділ «Стани й контроль (Ч7a)» — нові поля `applyCondition` (`saveEnds.tally`, `breakOnDamageFrom`, `escapeDc: true | number`, `endsOn: ['allyHelp']`), перенос полів на ефект через `withEffectPatch`, прохід `applyEventEnds` у `runAbilities` (лише `damageTaken` з `actorId`, глибина 0), `ownAttack/ownCast/ownDamage` = наявний патерн `grantAbility + endEffect` (не поле), `casting.limits` заклинань і ключ `spell:<id>`, `cooldownRounds` ≠ «до наступного ходу» (`perTurn: 1`), свідомо не змодельовано: соціальна перевага charmed, `deafened` без перевірок, чуття в frightened, `endsOn` інертне у WFRP.
   - `docs/architecture/battle.md`: frightened і видимість джерела (`seesFrightSource`), втеча з `restrained` і спільне зняття Constrict, d20-дія `freeAlly`, лічильник рятівок і `round` у `rollEnds`, гейт/запис лімітів заклинань, лінивий пул перезарядки й спільний `rechargePools`.
   - `docs/STATUS.md`: запис «Епік «Покриття здібностей», частина 7a — стани й контроль (`feat/ability-coverage-p7`, ../dnd-tracker-conditions, 2026-12-01, НЕ змерджено, шаблони НЕ опубліковано)» з «Гейти», «Приріст FULL/PARTIAL/NONE», «Відкрито» (відхилення п.8, п.9; Infernal Tail; Nightmare-гілка HP, якщо пропущена; 7b: `forcedAction`/Confusion, `grantAction only`, `actionOrBonus`, `breakConcentration`, `stabilize`).
   - What's new: запис у `lib/onboarding/whats-new.ts` (id на кшталт `conditions-control`) + `whatsNew.<id>.{title,body}` у `messages/uk/whatsNew.json` і `messages/en/whatsNew.json` (зачарування спадає від шкоди, страх лише поки джерело видно, втеча з пут, «Звільнити союзника», перезарядка заклинань).
6. Живий прогін у браузері (Charm Person + удар союзника; Web + втеча; Flesh to Stone 3 ходи; заклинання з `recharge`) — лише за згодою власника; якщо не робився — так і записати в STATUS.
7. Merge/push/публікація шаблонів (`pnpm constructor:srd-template`) — лише після «так» власника.
