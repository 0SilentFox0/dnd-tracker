# Покриття здібностей Ч7b — примус, економіка дій, концентрація, стабілізація. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають і `tsc` НЕ запускають** (рішення власника): пишуть тести, дозволено лише `pnpm exec eslint --fix <змінені файли>` (і там, де сказано, `pnpm systems:index`, `pnpm srd:build`, `pnpm template validate srd-5.2`). Один повний `pnpm test:run` + tsc + cycles + eslint по змінених папках наприкінці робить контролер (Task 10). Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю.

**Goal:** закрити решту Ч7 епіку: примусова поведінка на початку ходу цілі (Command, Confusion), обмежена додаткова дія (Haste) і «дія АБО bonus» (Slow), Dash bonus-дією (Expeditious Retreat), злам концентрації (Sleet Storm, Earthquake) і перешкода на неї (Cloud of Insects), стабілізація (Spare the Dying), абсолютний HP-гейт (Nightmare, Power Word Stun, Divine Word).

**Architecture:** `forcedAction` — core-ефект наданої здібності `turnStart` (Ч1): пише стан ходу `battleData.forcedAction` і гасить прапорці дій, тож наявні серверні перевірки блокують дії самі; цикл ходу пропускає `halt/drop/prone` і запускає узагальнений `runBerserkTurn` для `attackRandom`; рух `approach/flee` перевіряється поряд із frightened. Економіка: два центральні хелпери (`applyMainActionUsed` + новий `applyBonusActionUsed`) читають нові маркери Slow і стан обмежених дій Haste; вхідні точки (атака, каст, здібність, core-дія, піке) питають один чистий гейт. `breakConcentration` — через `sustain.drop`, `stabilize` — module-effect `deathsaves`, `when` + `hpAtMost` — контейнер з умовою на кожну ціль.

**Tech Stack:** TypeScript strict, Zod 4, Vitest, next-intl.

**Spec:** `docs/archive/superpowers/2026-12-01-ability-coverage-p7b-conditions.md` — прочитати перед задачею («Рішення 7b», «Тест-кейси», «Дані»). Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Глобальні обмеження», «Що перевикористовуємо», «Фокус рев'ю»). Формат/звички — Ч7a (`docs/archive/superpowers/2026-12-01-ability-coverage-p7a-plan.md`).

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`. `stabilize` — у `systems/deathsaves`, тег концентрації — у `systems/d20/rules/concentration/check.ts`; core бачить концентрацію лише через `ruleSystemOf(rules).magic.sustain`.
- Кожен новий вид/поле: Zod (опційне) + реєстр (`lib/utils/abilities/registry/effects/index.ts` fields + `describe`) + редактор через `FieldRenderer` + `summary` (`abilityRegistry.summary.effects.*`) + i18n `uk` і `en`.
- Старі рядки (`randomOf` без `weights`, `grantAction` без `only`, `cunningAction` без `actions`, `grantAbility` без `saveEnds`/`markers`, `saveDisadvantage` без `vsTags`) валідні й поводяться як раніше — тест на кожне.
- Стан бою — лише в пайплайні `runBattleMutation`; відповіді — дельти. Нові поля `battleData` персистяться через `ParticipantState` (`lib/utils/battle/store/types.ts`) + `split-participant.ts` + `participant-patch.ts`.
- Імпорти лише `@/…`; `lib/utils` не імпортує `lib/server`; цикли — `pnpm cycles` (контролер).
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена. Тести — у сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), серверні — `lib/server/battles/__tests__/mutations/fixtures.ts`.
- Дані — лише в джерелах (`scripts/srd/overrides/*`), JSON — через `pnpm srd:build`. Публікація — лише після «так» власника.

## Review Focus

1. **Старі рядки й старі шляхи:** `randomOf` без `weights` рівномірний; `grantAction` без `only` не створює `restrictedActions`; `cunningAction` без `actions` дає всі три; HOMM `actionsPerTurn`-пул не обмежений; перехід інлайн `hasUsedBonusAction: true` → `applyBonusActionUsed` не змінив поведінку без маркерів — тести в Task 1, 3, 5.
2. **Примус і відключення гравця/НПС:** `halt/drop/prone` пропускають хід без участі клієнта (кінець ходу, `saveEnds`, `effectExpired` відпрацьовують), `attackRandom` без жертв не зависає; два примуси за хід — діє перший; примус зникає з наступним ходом (`resetTurnState`) — тести в Task 3, 4.
3. **Обхід через API:** дія/bonus під примусом, рух у заборонений бік, каст/здібність обмеженою дією Haste, друга атака під Slow — 422 на сервері, не лише в UI — тести в Task 4, 5.
4. **`when` у заклинанні зберігає семантику spell-шкоди:** гілка `dealDamage { spellRoll }` усередині `when` отримує той самий кидок/половину за сейв, що й верхньорівнева; умова рахується по кожній цілі окремо (дві цілі з різними HP — різні гілки) — тест у Task 2.
5. **Носій надання з `saveEnds`/`markers`:** успішний сейв знімає носія разом зі здібністю й маркерами (`effectExpired` стріляє), концентрація кастера теж знімає; два касти не дублюють маркери — тест у Task 6.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/abilities/schema/{effects,kinds,conditions}.ts` | `forcedAction`, `breakConcentration`, `when`, `randomOf.weights`, `grantAction.only`, `cunningAction.actions`, `saveDisadvantage.vsTags`, `hpAtMost`, маркери, `nestedEffects` |
| `lib/utils/spells/model/schema.ts` | `grantAbility.saveEnds/markers`, `when` у `SpellEffectSchema` |
| `lib/constants/battle.ts`, `types/battle.ts`, `lib/utils/battle/store/{types,split-participant,participant-patch}.ts` | маркери, `ForcedActionState`, `RestrictedActionsState` |
| `lib/utils/abilities/registry/{conditions.ts,effects/index.ts,effects/forced.ts(new),effects/when.ts(new),effects/concentration.ts(new),effects/state.ts}` | рядки реєстру й apply |
| `lib/utils/battle/spell/cast/{effects,state,grant-ability}.ts`, `lib/utils/battle/spell/caster-dice.ts` | `when` у касті, носій з `saveEnds/markers` |
| `lib/utils/battle/turn/{turn-state,turn-start,run-advance-turn-loop,berserk}.ts`, `lib/utils/battle/grid/path.ts`, `lib/server/battles/mutations/move/move-mutation.ts` | очищення, пропуск, авто-атака, рух |
| `lib/utils/battle/participant/{helpers,restricted-actions(new)}.ts`, `lib/utils/battle/attack/attacks-left.ts` + вхідні точки | економіка |
| `systems/d20/rules/{actions/availability,actions/run,concentration/check,saves/roll-save}.ts` | Dash-bonus, гейт core-дій, тег концентрації |
| `systems/deathsaves/rules/{ability-module-effects,ability-module-effect-rows,ability-install}.ts` (new) | `stabilize` |
| `components/abilities/fields/{FieldRenderer,ConditionField(new)}.tsx`, `components/spells/form/effects/editors/GrantAbilityEditor.tsx`, `components/battle/turn/{MyTurnControls,TurnRestrictionNotice(new)}.tsx` | редактор і UI |
| `scripts/srd/overrides/{spells,spells-riders,spells-utility,monster-actions}.ts` | дані |

---

### Task 1: Схеми, типи, стан учасника, `nestedEffects`

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`GrantActionSchema` ~320, `cunningAction` ~292, `saveDisadvantage` ~270, `RandomOfSchema` ~625, `BaseEffectSchema`/`EffectSchema`, `BASE_EFFECTS`), `lib/utils/abilities/schema/kinds.ts` (`SAVE_SOURCE_TAGS`, `CONDITION_KEYS`, нові константи), `lib/utils/abilities/schema/conditions.ts` (`hpAtMost`), `lib/utils/spells/model/schema.ts` (`GrantAbilitySchema` ~296, `SpellEffectSchema`), `lib/constants/battle.ts` (`EffectMarker`), `types/battle.ts` (battleData ~365–395), `lib/utils/battle/store/{types.ts,split-participant.ts,participant-patch.ts}`
- Modify (перехід на `nestedEffects`): `lib/utils/abilities/schema/ability.ts:178`, `lib/utils/abilities/target-rules.ts:15`, `lib/utils/abilities/class-columns.ts:32,146`, `lib/utils/abilities/editor.ts:189`, `lib/utils/battle/spell/cast/state.ts:154` (`flatEffects`), `lib/utils/battle/spell/caster-dice.ts` (там, де обходить ефекти)
- Test: `lib/utils/abilities/schema/__tests__/p7b-schemas.test.ts`, `lib/utils/battle/store/__tests__/split-participant.test.ts` (доповнити)

**Interfaces (Produces):**
```ts
// schema/kinds.ts
export const FORCED_ACTIONS = ['approach','flee','drop','prone','halt','wander','attackRandom','normal'] as const;
export type ForcedActionKind = (typeof FORCED_ACTIONS)[number];
export const RESTRICTED_ACTION_KINDS = ['attack1','dash','disengage','hide','utilize'] as const;
export type RestrictedActionKind = (typeof RESTRICTED_ACTION_KINDS)[number];
export const CUNNING_ACTION_KEYS = ['dash','disengage','hide'] as const;
export const SAVE_SOURCE_TAGS = ['breath', 'concentration'] as const;
CONDITION_KEYS += EffectMarker.ACTION_OR_BONUS, EffectMarker.ONE_ATTACK
// lib/constants/battle.ts EffectMarker
ACTION_OR_BONUS: 'action_or_bonus', ONE_ATTACK: 'one_attack'
// schema/conditions.ts
| { type: 'hpAtMost'; who: ConditionSubject; amount: number }   // z.number().int().min(1).max(10000)
// schema/effects.ts
const ForcedActionSchema = z.object({ kind: z.literal('forcedAction'), action: z.enum(FORCED_ACTIONS), ...target });
const BreakConcentrationSchema = z.object({ kind: z.literal('breakConcentration'), save: z.object({ ability: AbilityKeySchema }).optional(), ...target });
GrantActionSchema += { only: z.array(z.enum(RESTRICTED_ACTION_KINDS)).min(1).optional() } // refine: only requires extraActions
cunningAction += { actions: z.array(z.enum(CUNNING_ACTION_KEYS)).min(1).optional() }
saveDisadvantage += { vsTags: z.array(z.enum(SAVE_SOURCE_TAGS)).min(1).optional() }
RandomOfSchema += { weights: z.array(z.number().int().min(1).max(20)).optional() } // refine: weights.length === options.length
export const WhenSchema = z.object({
    kind: z.literal('when'),
    if: ConditionSchema,
    then: z.array(NonRandomEffectSchema).min(1).max(4),
    else: z.array(NonRandomEffectSchema).max(4).optional(),
});
BaseEffectSchema/EffectSchema = [...BASE_EFFECTS(+ForcedAction, +BreakConcentration), RandomOfSchema, WhenSchema]
export function nestedEffects(e: { kind: string }): NonRandomEffect[] | null // randomOf → options; when → [...then, ...(else ?? [])]; else null
// spells/model/schema.ts
GrantAbilitySchema += {
    saveEnds: z.object({ ability: AbilityKeySchema }).optional(),
    markers: z.array(z.enum([EffectMarker.NO_BONUS_ACTION, EffectMarker.NO_REACTION, EffectMarker.SKIP_ACTION])).min(1).max(3).optional(),
}
SpellEffectSchema = [...BASE_EFFECTS, RandomOfSchema, WhenSchema, ...SPELL_ONLY_EFFECTS]
// types/battle.ts (battleData) + ParticipantState
forcedAction?: { action: ForcedActionKind; sourceId?: string; direction?: Direction8 };
restrictedActions?: { only: RestrictedActionKind[]; left: number };
```

**Decisions:**
- `ForcedActionSchema`/`BreakConcentrationSchema` — у `BASE_EFFECTS` (обидва годяться в `randomOf`/`when`). `WhenSchema` — поруч із `RandomOfSchema`, не в `BASE_EFFECTS` (без рекурсії, як `randomOf`); `NonRandomEffect` тип не змінюється.
- `hpAtMost` у `CONDITION_REGISTRY` (`registry/conditions.ts`) і `evaluateCondition` додає Task 2 — тут лише схема й тип (TS-switch у `evaluateCondition`/`describeCondition` має `default`/exhaustive? якщо exhaustive — Task 1 додає гілки з реалізацією `currentHp <= amount` і сегментом `summary.conditions.hpAtMost`, щоб tsc не впав).
- `ConditionSchema` імпортується в `schema/effects.ts` з `./conditions` (циклу немає — `conditions.ts` імпортує лише `kinds`).
- Перехід на `nestedEffects`: кожне місце, що зараз має `e.kind === 'randomOf' ? e.options : …`, бере `nestedEffects(e) ?? [e]` (або рекурсивний еквівалент). `class-columns.scaleEffect` для `when` мапить `then`/`else` (повертає новий `when`). `editor.ts:189` — `target` не переноситься і для `when`.
- `split-participant.ts`: `forcedAction`/`restrictedActions` — як `pendingExtraActions` (три місця: деструктуризація ~37, ~90, складання ~195); `participant-patch.ts` — додати в `battleData` список.
- Рядки реєстру нових видів (`when` — Task 2, `forcedAction` — Task 3, `breakConcentration` — Task 7) у цій задачі **не** додаються і заглушок немає: `EFFECT_REGISTRY` типізований `[K in EffectKind]`, тож tsc між Task 1 і Task 7 тимчасово червоний — це нормально, tsc запускає лише контролер наприкінці.

- [ ] Тести (`p7b-schemas.test.ts`): старі рядки валідні без змін — `randomOf` 2 опції без `weights`, `grantAction {extraActions:1}`, `flag cunningAction`, `flag saveDisadvantage {abilities:'all'}`, `grantAbility` без `saveEnds/markers`; нові приймаються — `forcedAction {action:'halt', target:'self'}`, `breakConcentration {save:{ability:'constitution'}}`, `randomOf {weights:[1,5,2,2], options:4}`, `grantAction {extraActions:1, only:['attack1','dash']}`, `cunningAction {actions:['dash']}`, `saveDisadvantage {abilities:['constitution'], vsTags:['concentration']}`, `when {if:{type:'hpAtMost',who:'eventTarget',amount:20}, then:[applyCondition unconscious], else:[dealDamage]}`, `grantAbility {saveEnds:{ability:'wisdom'}, markers:['no_bonus_action','no_reaction']}`, `applyCondition {condition:'action_or_bonus'}`; відкидаються — `weights` іншої довжини, `weights:[0,1]`, `grantAction {only:['dash']}` без `extraActions`, `forcedAction {action:'dance'}`, `when` з `then: []`, `when` усередині `when.then`, `hpAtMost amount 0`. `nestedEffects`: randomOf → options, when → then+else, `dealDamage` → `null`. `SpellEffectSchema` приймає `when` і `forcedAction`. `split-participant`: `forcedAction`/`restrictedActions` переживають split→merge; без них — ключів немає.
- [ ] Реалізація.
- [ ] Commit `feat(abilities): part 7b schemas (forcedAction, when, hpAtMost, breakConcentration, restricted actions)`.

### Task 2: `hpAtMost` + `when` — рушій, касти, редактор, i18n

**Files:**
- Create: `lib/utils/abilities/engine/core/when.ts`, `lib/utils/abilities/registry/effects/when.ts`, `components/abilities/fields/ConditionField.tsx`
- Modify: `lib/utils/abilities/registry/conditions.ts` (`CONDITION_REGISTRY`, `describeCondition`, `evaluateCondition`), `lib/utils/abilities/registry/effects/index.ts` (рядок `when`), `lib/utils/abilities/registry/fields.ts` (`FieldInput` + `'condition'`), `components/abilities/fields/FieldRenderer.tsx`, `lib/utils/battle/spell/cast/effects.ts` (`applyTo` ~460), `messages/{uk,en}/{abilityRegistry,abilityEditor}.json`
- Test: `lib/utils/abilities/engine/core/__tests__/when.test.ts`, `lib/utils/battle/spell/cast/__tests__/when-cast.test.ts`, `components/abilities/fields/__tests__/condition-field.test.tsx` (`// @vitest-environment happy-dom`)

**Interfaces (Produces):**
```ts
// engine/core/when.ts
export function narrowEventTarget(e: AbilityEvent, targetId: string): AbilityEvent;
export function whenBranch(
    effect: Extract<Effect, { kind: 'when' }>,
    i: { owner: BattleParticipant; targetId: string; participants: BattleParticipant[]; event: AbilityEvent | null }
): NonRandomEffect[]; // then | else ?? []
```

**Decisions:**
- `narrowEventTarget`: події з `targetId` → `{ ...e, targetId }`; `spellCast` → `{ ...e, targetIds: [targetId] }`; `action`/`bonusAction` → `{ ...e, targetIds: [targetId] }`; інші → `{ type: 'action', actorId: owner.basicInfo.id, targetIds: [targetId] }`. `event === null` → той самий синтетичний `action`.
- `hpAtMost`: `subjects(c.who, ctx).some(p => p.combatStats.currentHp <= c.amount)`; поля реєстру `[WHO, { name: 'amount', input: 'number' }]`; сегмент `summary.conditions.hpAtMost { who, amount }` («{who}: HP ≤ {amount}» / «{who} має не більше {amount} HP»).
- Рядок `when` (registry, `static: false`): fields `[{ name: 'if', input: 'condition' }, { name: 'then', input: 'effects' }, { name: 'else', input: 'effects', optional: true }]`; `describe` → `seg('summary.effects.when', { if: describeCondition(e.if), then: {join:', ', items: e.then.flatMap(describeEffect)}, hasElse, else })`; `apply`: розбити `i.targetIds` за `whenBranch` на `thenIds`/`elseIds`, далі для кожної гілки по черзі `applyEffect({ ...i, effect: b, targetIds })` (як `randomOf`, з `resolveTargetIds`, якщо в гілковому ефекті свій `target`) — накопичувати `participants`/`messages`/`events`/`downed`/`summons`.
- Касти: у `applyTo` (`spell/cast/effects.ts`) першою гілкою: `if (effect.kind === 'when') { for (const b of whenBranch(effect, { owner: caster, targetId: id, participants: state.flow.ps, event: null })) applyTo(state, b, effectIndex, id, index); return; }` — тож `dealDamage` у гілці йде через `dealSpellDamage` (сейв/половина/крит як у верхнього рівня). `state.ts` (`usesRoll`, `isDamageEffect`-обходи, `flatEffects`) бачать гілки через `nestedEffects` (Task 1).
- Редактор: `FieldInput 'condition'` → `ConditionField` (`FieldProps<Condition>`) обгортає наявний `components/abilities/editor/ConditionEditor.tsx` (той самий, що в `ConditionSection`); дефолт нового `when` у `baseEffect` (`lib/utils/abilities/editor.ts`): `{ kind: 'when', if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 }, then: [{ kind: 'note', text: '…' }] }` — перевірити, що дефолт проходить схему (тест на `newEffect('when')`, як для інших видів). Вкладені `then/else` — `NestedEffectsEditor` (як `randomOf.options`).
- i18n: `abilityRegistry.summary.effects.when` («якщо {if}: {then}{hasElse, select, yes {; інакше: {else}} other {}}»), `abilityRegistry.summary.conditions.hpAtMost`, назва виду `abilityRegistry.effects.when` / умови `abilityRegistry.conditions.hpAtMost` (точні шляхи — як у сусідів `randomOf`/`hpBelow`), `abilityEditor.fields.{if,then,else,amount}`.

- [ ] Тести: `evaluateCondition hpAtMost` — 20 HP при amount 20 → true, 21 → false, `tempHp` не рахується. `whenBranch` — ціль 15 HP → then, 30 HP → else, `else` відсутній → `[]`. Registry `when.apply` з двома цілями (15 і 30 HP), `then: [applyCondition unconscious]`, `else: [dealDamage 5]` → перша unconscious без шкоди, друга −5 HP без стану. Каст (`when-cast.test.ts`, фікстура касту як у сусідніх `spell/cast/__tests__`): Nightmare-подібний `resolution: save wisdom`, `effects: [when hpAtMost 20 → applyCondition unconscious, else → dealDamage {spellRoll}]` — провал сейву ціллю з 18 HP: стан, HP без змін; ціль із 40 HP: шкода = кидок заклинання, стану немає; успішний сейв — нічого (як `onSuccess: 'none'`). `describe` `when` дає сегмент `summary.effects.when` з `hasElse`. `ConditionField` — вибір `hpAtMost` + amount 20 → `onChange({type:'hpAtMost', who:'eventTarget', amount:20})`.
- [ ] Реалізація + i18n обома мовами.
- [ ] Commit `feat(abilities): when container and hpAtMost condition`.

### Task 3: `randomOf.weights` і ефект `forcedAction`

**Files:**
- Create: `lib/utils/abilities/registry/effects/forced.ts`
- Modify: `lib/utils/abilities/registry/effects/index.ts` (рядок `randomOf` ~537: `weights`; рядок `forcedAction`), `lib/utils/battle/turn/turn-state.ts` (`resetTurnState`: `forcedAction: undefined`, `restrictedActions: undefined`), `messages/{uk,en}/{abilityRegistry,abilityEditor,abilityText}.json`
- Test: `lib/utils/abilities/registry/__tests__/forced-action.test.ts`, `lib/utils/abilities/registry/__tests__/random-of-weights.test.ts`

**Interfaces (Produces):**
```ts
// registry/effects/forced.ts
export function applyForcedAction(input: EffectApplyInput<Of<'forcedAction'>>): EffectApplyResult;
export function describeForcedAction(e: Of<'forcedAction'>): Segment[];
export const forcedActionOf = (p: BattleParticipant) => p.battleData.forcedAction;
export const FORCED_SKIPS_TURN: ReadonlySet<ForcedActionKind> = new Set(['halt', 'drop', 'prone']);
export const FORCED_BLOCKS_ACTIONS = (a: ForcedActionKind) => a !== 'normal';
// randomOf
export function pickWeighted<T>(options: readonly T[], weights: readonly number[] | undefined, rng: Rng): { option: T; roll?: number; sides?: number };
```

**Decisions:**
- `randomOf.apply`: `pickWeighted` — без `weights` = `pickOne` як було (без `roll`); з `weights` кидок `1..sum` (`rollDie(sum, rng)` або `Math.floor(rng()*sum)+1`), опція — перша, де накопичена сума ≥ кидка; повідомлення `abilityText.log.randomOfRoll { ability, roll, sides }` перед повідомленнями опції. `describe` з `weights`: пункти `«{range}: {effect}»` (1, 2–6, 7–8, 9–10) — сегмент `summary.effects.randomOfWeighted { sides, items }`; поле редактора `{ name: 'weights', input: 'numberList', optional: true }`.
- `applyForcedAction` для кожної цілі `id` з `targetIds`:
  1. Гейт: `input.event.type === 'turnStart' && input.event.actorId === id`, інакше no-op + `abilityText.log.forcedActionIgnored { ability }` (один раз).
  2. Якщо `battleData.forcedAction` уже є — no-op + `abilityText.log.forcedActionAlready { target }`.
  3. `sourceId = input.ability.grantedBy?.casterId ?? (input.ownerId !== id ? input.ownerId : undefined)`.
  4. `normal` → лише лог. Інакше: `forcedAction = { action, sourceId }`, `actionFlags.hasUsedAction = hasUsedBonusAction = true`, `battleData.pendingExtraActions = 0`, `restrictedActions = undefined`.
  5. `flee` → `battleData.extraMovement = (extraMovement ?? 0) + baseMovement(p, ctx.rules)` (`grid/path.ts`; так само рахує core-дія `dash`, перевірити `systems/d20/rules/actions/run.ts:148` і взяти той самий вираз/хелпер). `wander` → `direction = pickOne(DIRECTIONS_8, ctx.rng)` (масив `Direction8` — знайти наявну константу поруч із `facing`, інакше локальний масив). `prone` → `applyEffect({ ...input, effect: { kind: 'applyCondition', condition: 'prone', target: 'self' }, targetIds: [id] })` (так само, як `timed('prone')` у даних Grease; без тривалості — перевірити, що `ApplyConditionSchema` дозволяє і що стан `prone` знімається `standUp`).
  6. Лог: `abilityText.log.forcedAction { ability, target, action: textRef('abilityRegistry.options.forcedAction.<action>'), source? , direction? }`.
- `resetTurnState` очищує обидва поля **до** `turnStart`-здібностей (порядок у `processStartOfTurn`: `resetTurnFlags` → … → `runAbilities(turnStart)` — уже такий).
- Поля реєстру `forcedAction`: `{ name: 'action', input: 'select', options: FORCED_ACTIONS.map(value => ({ value })) }`, `TARGET_FIELD`; `describe` → `summary.effects.forcedAction { action }`. Редактор здібностей: підказка для поля (i18n `abilityEditor.hints.forcedActionTurnStart`: «Діє лише на початку ходу носія — використовуйте в наданій здібності з тригером "початок ходу"»). Валідація (`schema/ability.ts` `effectIssues`): `forcedAction` при `trigger.event !== 'turnStart'` → issue `abilities.validation.forcedActionTurnStart` (+ i18n `validation`/`abilities` за місцем, де лежать сусідні `abilities.validation.*`).

- [ ] Тести (`forced-action.test.ts`, фікстура d20-правил як у Ч7a): `halt` на події `turnStart` носія → `forcedAction.action === 'halt'`, обидва прапорці true, пул 0; та сама дія на події `turnStart` **іншого** учасника — без змін + лог `forcedActionIgnored`; другий `forcedAction` за хід — перший лишається; `normal` — прапорці не чіпає; `flee` — `extraMovement` = базовий рух; `prone` — у носія стан `prone`; `wander` з фіксованим `rng` — детермінований `direction`; `sourceId` з `grantedBy.casterId`; `resetTurnState` прибирає `forcedAction` і `restrictedActions`. `random-of-weights.test.ts`: `weights [1,5,2,2]` з `rng` 0.0 → опція 0 (кидок 1), 0.15 → опція 1 (кидок 2), 0.65 → опція 2 (кидок 7), 0.95 → опція 3 (кидок 10); лог містить `randomOfRoll` з `sides: 10`; без `weights` — поведінка як була (наявний тест `randomOf` не змінюється).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(abilities): weighted randomOf and forcedAction effect`.

### Task 4: Цикл ходу й рух під примусом

**Files:**
- Modify: `lib/utils/battle/turn/turn-start.ts` (повернення `processStartOfTurn` ~620: `skipTurn` для `FORCED_SKIPS_TURN`), `lib/utils/battle/turn/run-advance-turn-loop.ts` (~469: гілка `attackRandom` перед берсерком), `lib/utils/battle/turn/berserk.ts` (`pick`), `lib/utils/battle/grid/path.ts` (`frightenedBlocksMove` ~359 → `directionalMoveBlock`), `lib/server/battles/mutations/move/move-mutation.ts:141`, `lib/constants/api-errors.ts`, `messages/{uk,en}/{errors,battleLog}.json`
- Test: `lib/utils/battle/turn/__tests__/forced-turn.test.ts`, `lib/utils/battle/grid/__tests__/directional-move.test.ts`, `lib/server/battles/__tests__/mutations/move-forced.test.ts`

**Interfaces:**
- Consumes: `forcedActionOf`, `FORCED_SKIPS_TURN` (Task 3).
- Produces:
```ts
// grid/path.ts
export type MoveBlock = 'frightened' | 'forcedApproach' | 'forcedFlee';
export function directionalMoveBlock(map, participants, mover, to): MoveBlock | null;
export const frightenedBlocksMove = (...) => directionalMoveBlock(...) === 'frightened'; // keep the export for current callers/tests
// berserk.ts
interface BerserkTurnParams { …; pick?: 'nearest' | 'randomInReach' }
```

**Decisions:**
- `processStartOfTurn`: якщо `isActive(finalParticipant)` і `FORCED_SKIPS_TURN.has(forcedActionOf(finalParticipant)?.action)` → `skipTurn: true` (той самий шлях, що `unableToUseAnyAttackOrSpell`). Повідомлення примусу вже в `abilityMessages` (лог `turnStart`).
- Цикл: після `if (beforeAuto.awaiting) …` і **перед** берсерком: `forcedActionOf(turnResult.participant)?.action === 'attackRandom'` → `runBerserkTurn({ …як для берсерка, bonusPercent: 0, pick: 'randomInReach' })`, ті самі `st.order`/`st.log`/`verdict`/`continue`. `runBerserkTurn` ігнорує `cannotAct` для цього режиму? — **Ні:** примус гасить `hasUsedAction`, тож для `pick: 'randomInReach'` перевірку `cannotAct` пропустити (атака — частина примусу, RAW «takes the Attack action»); для берсерка поведінка без змін.
- `randomInReach`: жертви — `victims` (як зараз: усі, крім себе, `isTargetable`, будь-яка сторона), відфільтровані `participantDistance(b, p, grid) <= meleeReachCells(b, attack, reachRules)` (`grid/reach-check.ts`; `reachRules` — звідки його бере атака, знайти `meleeReachCells(` у `attack/`), лише ближня атака (`attack.type` melee); вибір — `pickOne(inReach, rng)`. Без мапи/позиції — усі `victims`. Порожньо → рядок `battleLog.forced.noTarget { name }` і `finishTurn`. Префікс логу атаки — `battleLog.forced.prefix` (замість `battleLog.berserk.prefix`).
- `directionalMoveBlock`: спершу наявна перевірка frightened (без змін), потім `forcedAction` з `sourceId`: джерело активне й на мапі; `approach` — блок, якщо `distance(dest, source) > distance(current, source)`; `flee` — якщо `<`. Ті самі `footprintDistance`/`cellsOf`, що й frightened. `move-mutation.ts`: мапа `MoveBlock` → `API_ERRORS.BATTLE_FRIGHTENED_NO_APPROACH` / нові `BATTLE_FORCED_APPROACH` (`errors.battleForcedApproach`: «Під наказом можна лише наближатися до джерела») / `BATTLE_FORCED_FLEE` (`errors.battleForcedFlee`: «Під примусом можна лише віддалятися від джерела»).

- [ ] Тести: цикл (`forced-turn.test.ts`, як наявні тести `run-advance-turn-loop`/берсерка): учасник із наданою здібністю `turnStart → forcedAction halt` — хід пропущено, наступний активний — інший учасник, лог має рядок примусу; `saveEnds`-ефект носія кидається на кінці пропущеного ходу (наявний механізм); `attackRandom` з одним ворогом у досяжності й одним далеко — атака лише по ближньому; нікого в досяжності — рядок `noTarget`, хід закінчено; берсерк без змін (наявні тести). Рух: `approach` — крок далі від джерела → `forcedApproach`, ближче — `null`; `flee` — навпаки; джерело мертве/поза мапою — `null`; frightened — як було. Мутація `move` під `flee` у бік джерела → 422 з `errors.battleForcedFlee`. Під `flee` мутація атаки й bonus-здібності → 422 (`action_used`) — прапорці виставив примус.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): forced turns (skip, random attack) and forced movement direction`.

### Task 5: Економіка дій — Slow, Haste, Dash bonus-дією

**Files:**
- Create: `lib/utils/battle/participant/restricted-actions.ts`
- Modify: `lib/utils/battle/participant/helpers.ts` (`applyMainActionUsed`, новий `applyBonusActionUsed`), `lib/utils/battle/attack/attacks-left.ts` (`attacksPerAction` ~7, `spendFromPool` ~132), місця витрати bonus-дії: `lib/utils/battle/pipeline/ability-use.ts:76–80`, `lib/utils/battle/attack/process/run.ts:262`, `lib/utils/battle/spell/cast/finish.ts:45`, `lib/server/battles/mutations/swap-gear/swap-gear-mutation.ts:98`, `systems/d20/rules/actions/run.ts:90–96` (лише **витрата**; `critical.ts:230` — перевірити семантику, якщо це «втрата bonus» від криту — не чіпати); `lib/utils/abilities/registry/effects/state.ts` (`applyGrantAction`: `only`), вхідні гейти: `lib/utils/battle/attack-phase/request.ts` (~206), `lib/server/battles/mutations/spell/cast-preflight.ts` (~246), `lib/utils/battle/pipeline/ability-use.ts` (`USAGE.action`), `lib/utils/battle/maneuvers/dive.ts`, `systems/d20/rules/actions/{availability,run}.ts`; `lib/utils/abilities/registry/effects/{index.ts,flags.ts}` (поля `only`, `cunningAction.actions`), `messages/{uk,en}/{abilityRegistry,abilityEditor,errors,battleActions}.json`, `lib/constants/api-errors.ts`
- Test: `lib/utils/battle/participant/__tests__/economy-markers.test.ts`, `lib/utils/battle/participant/__tests__/restricted-actions.test.ts`, `systems/d20/rules/actions/__tests__/cunning-actions.test.ts`, `lib/server/battles/__tests__/mutations/restricted-action.test.ts`

**Interfaces (Produces):**
```ts
// participant/helpers.ts
export function applyBonusActionUsed(p: BattleParticipant): BattleParticipant;
// participant/restricted-actions.ts
export type ActionUse = RestrictedActionKind | 'spell' | 'ability' | 'other' | CoreActionKeyLike; // core-action keys pass as string
export const availableActions = (p: BattleParticipant) => (p.actionFlags.hasUsedAction ? 0 : 1) + (p.battleData.pendingExtraActions ?? 0);
export const restrictedOnly = (p: BattleParticipant) => { const r = p.battleData.restrictedActions; const a = availableActions(p); return !!r && r.left > 0 && a > 0 && r.left >= a; };
export function restrictedActionBlock(p: BattleParticipant, use: string): LogLine | null; // restrictedOnly && !only.includes(use) → textRef('battleActions.restricted.only', { list })
export function grantRestricted(p: BattleParticipant, n: number, only: RestrictedActionKind[]): BattleParticipant;
```

**Decisions:**
- **Slow-маркери** (`hasEffectMarker` з `participant/state.ts`): `applyMainActionUsed` — після звичайної логіки, якщо `ACTION_OR_BONUS` → `hasUsedBonusAction: true`, `pendingExtraActions: 0`. `applyBonusActionUsed` — `hasUsedBonusAction: true`; якщо `ACTION_OR_BONUS` → `hasUsedAction: true`, `pendingExtraActions: 0`. `attacksPerAction` → `0`, якщо `ONE_ATTACK`. Маркери кладе `applyCondition` (механічні ключі з `CONDITION_KEYS`, Task 1).
- **Haste:** `applyGrantAction` з `only` → після `grantExtraActions` виклик `grantRestricted(p, extraActions, only)` (`left += n`, `only` — об'єднання); `restrictedActions` скидає `resetTurnState` (Task 3). `applyMainActionUsed` наприкінці: якщо `restrictedActions` є — `left = min(left, availableActions(after))` (споживання в режимі `restrictedOnly` зменшує `left`). `spendFromPool`: якщо `restrictedOnly(p)` **до** витрати → `withAttacksLeft(applyMainActionUsed(p), 0)` (одна атака, `attack1`).
- **Гейти (сервер):** `restrictedActionBlock(actor, use)` → 422 `action_rejected` з причиною: атака (`request.ts`, `use: 'attack1'`, перед витратою; бонусні/реакційні атаки не перевіряти), каст основною дією (`cast-preflight.ts`, `use: 'spell'`, лише якщо каст коштує `action`), здібність `trigger: action` (`ability-use.ts`, `use: 'ability'`), піке (`dive.ts`, `use: 'other'`), d20 core-дія з `cost === 'action'` (`run.ts` `spendAction` і `availability.ts` `coreActionAvailability` — `use: key`; `dash/disengage/hide` збігаються з `RESTRICTED_ACTION_KINDS`). `utilize` у рушії ні з чим не збігається — задокументовано.
- **`cunningAction.actions`:** `coreActionCost` — бонус-вартість лише якщо хоч один прапорець `cunningAction` має `!actions || actions.includes(key)`. Поле реєстру `actions` (multiselect, опції `CUNNING_ACTION_KEYS`) у `flags.ts` `cunningAction: plain(...)` → рядок з полем (подивитись, як оформлені прапорці з полями поруч).
- `grantAction` fields += `{ name: 'only', input: 'multiselect', optional: true, options: RESTRICTED_ACTION_KINDS.map(...), visibleWhen: v => !!v.extraActions }`; `describeGrantAction` + `summary.effects.grantExtraOnly { n, list }`.
- i18n: `abilityRegistry.options.{restrictedAction.*, cunningActionKey.*}`, `abilityRegistry.options.condition.{action_or_bonus,one_attack}` (+ назви маркерів у місцях, де перекладаються інші механічні стани — знайти `no_bonus_action` у `messages/*/abilityRegistry.json`), `battleActions.restricted.only` («Додаткова дія — лише: {list}»), `errors.battleRestrictedAction`.

- [ ] Тести: `economy-markers` — без маркерів `applyMainActionUsed`/`applyBonusActionUsed` дають ті самі прапорці, що й до змін (у т.ч. пул: дія з пулом 1 → пул 0, `hasUsedAction` false); `action_or_bonus`: дія → bonus true + пул 0; bonus → дія true; `one_attack` → `attacksPerAction === 0` навіть з Extra Attack. `restricted-actions`: `grantAction {extraActions:1, only:['attack1','dash']}` на свіжому ході → `available 2, left 1, restrictedOnly false`; після першої дії (`applyMainActionUsed`) → `restrictedOnly true`; `restrictedActionBlock(p,'spell')` → рядок, `'dash'` → null; `spendFromPool` у режимі `restrictedOnly` дає `attacksLeft` 0; HOMM `actionsPerTurn +1` без `only` → `restrictedActions` відсутній. `cunning-actions`: прапорець без `actions` → dash/disengage/hide bonus (регресія); `actions:['dash']` → dash bonus, disengage — action. Мутації (`restricted-action.test.ts`, фікстури мутацій): Haste-учасник, перша дія — атака (Extra Attack пул цілий), друга — каст → 422, друга — core `dash` → ок; Slow-учасник: bonus-здібність після атаки → 422 (`action_used`/bonus).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): action-or-bonus and one-attack markers, restricted extra actions, cunning action subset`.

### Task 6: Носій `grantAbility` з `saveEnds` і `markers` + редактор

**Files:**
- Modify: `lib/utils/battle/spell/cast/grant-ability.ts` (~30–95; `saveDc` уже приходить), `components/spells/form/effects/editors/GrantAbilityEditor.tsx`, `messages/{uk,en}/spellEditor.json`
- Test: `lib/utils/battle/spell/cast/__tests__/grant-ability-save-ends.test.ts`, `components/spells/form/effects/editors/__tests__/grant-ability-editor.test.tsx` (доповнити наявний, якщо є)

**Decisions:**
- У `upsertTimedEffect` носія: `saveEnds: { ability, dc: saveDc }` (лише якщо `effect.saveEnds && saveDc !== undefined`), `effects: effect.markers?.map(type => ({ type, value: 100 }))` (формат маркера — як у `ActiveEffect.effects` станів; `skip_action` читається з `value` як відсоток — тому 100), `type: effect.saveEnds || effect.markers ? 'debuff' : 'buff'`.
- Кінцевий сейв — наявний `rollSaveEnds` (бере будь-який ефект із `saveEnds`) → `removeEffects` → `withGrantExpiry` прибирає здібність і маркери разом. Нічого в d20 не змінювати; перевірити тестом.
- Редактор: секція під «Тривалість» — `SaveEndsField` (наявний, без лічильника `tally` — передати проп/режим, якщо `SaveEndsField` його показує завжди; інакше простий `SelectField` характеристики з опцією «—») і `MultiSelectField` маркерів (опції — три ключі; підписи з `abilityRegistry.options.condition.*`). Round-trip тест форми не губить поля.

- [ ] Тести: каст із `grantAbility { saveEnds:{ability:'wisdom'}, markers:['no_bonus_action','no_reaction'] }` на ціль → носій має `saveEnds.dc` = DC касту, маркери видно `hasEffectMarker`; `rollSaveEnds` з успіхом (фіксований `rng`) → носій знято, `resolvedAbilitiesOf` без наданої здібності; провал — лишається; без нових полів — носій як раніше (`type: 'buff'`, без `saveEnds`). Повторний каст тим самим кастером — один носій (`stackable: false`), маркери не дублюються. Каст із концентрацією: `sustain.drop` кастера знімає носія разом із маркерами. Редактор: увімкнути маркер → `onChange` з `markers`, прибрати всі → поле зникає.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(spells): grantAbility carrier with saveEnds and markers`.

### Task 7: `breakConcentration`, тег концентрації, `stabilize`

**Files:**
- Create: `lib/utils/abilities/registry/effects/concentration.ts`, `systems/deathsaves/rules/{ability-module-effects.ts,ability-module-effect-rows.ts,ability-install.ts}`
- Modify: `lib/utils/abilities/registry/effects/index.ts` (рядок `breakConcentration`), `lib/utils/abilities/registry/effects/flags.ts` (`saveDisadvantage.vsTags` поле), `systems/d20/rules/saves/roll-save.ts` (`modeFrom`: `matchesSource` і для `saveDisadvantage`), `systems/d20/rules/concentration/check.ts` (`rollSave({ …, source: { tags: ['concentration'] } })`), згенеровані корені після `pnpm systems:index`, `messages/{uk,en}/{abilityRegistry,abilityEditor,abilityText,battleLog}.json`
- Test: `lib/utils/abilities/registry/__tests__/break-concentration.test.ts`, `systems/d20/rules/concentration/__tests__/concentration-tags.test.ts`, `systems/deathsaves/__tests__/stabilize.test.ts`

**Interfaces (Produces):**
```ts
export function applyBreakConcentration(input: EffectApplyInput<Of<'breakConcentration'>>): EffectApplyResult;
// systems/deathsaves/rules/ability-module-effects.ts
export const DEATHSAVES_MODULE_EFFECT_SCHEMAS = [z.object({ kind: z.literal('stabilize'), target: AbilityTargetSchema.optional() })] as const;
// ability-install.ts
export const DEATHSAVES_ABILITY_MODULE: AbilityModule = { moduleEffectRows: DEATHSAVES_MODULE_EFFECT_ROWS };
```

**Decisions:**
- `applyBreakConcentration`: `const sustain = ruleSystemOf(ctx.rules).magic.sustain`; для кожної цілі: `!sustain.holding(p)` → пропуск; з `save` — `savesOf(ctx.rules).roll({ target, ability, dc: input.ability.save?.dc ?? spellSaveDc(ctx.rules, owner) ?? 10, participants, rules, rng, vsSpell: true })`, успіх → рядок «утримує»; інакше `sustain.drop(ps, id, textRef('battleLog.concentration.reasons.broken', { ability: input.ability.name }))`. Без власного циклу по `each` (drop змінює інших учасників). Повідомлення сейву — як у `rollInitialSaves`.
- `saveDisadvantage.vsTags`: `modeFrom` фільтр `saveDisadvantage` += `matchesSource(e.flag, source)` (без `vsTags` — `true`, як було). Поле реєстру — як `vsTags` у `saveAdvantage` (скопіювати опис поля).
- `stabilize` (рядок модуля, як `changeMorale` у `systems/morale/rules/ability-module-effect-rows.ts`): `each(input, p => isDying(p) && !deathSavesOf(p)?.stable ? withDeathSaves(p, { ...FRESH_DEATH_SAVES, stable: true }) : null, names => textRef('abilityText.log.stabilize', { ability, target: names }))`; поля `[TARGET_FIELD]`; `describe` → `summary.effects.stabilize`. `withDeathSaves`/`deathSavesOf`/`FRESH_DEATH_SAVES` — `systems/deathsaves/rules/state.ts`; `isDying` — `lib/utils/abilities/engine/core/participants`. Після створення файлів — `pnpm systems:index` (генерує корені `module-effects.ts` і ability-install реєстр); закомітити згенероване.
- Перевірити: `systems/deathsaves/meta.ts` не потребує змін для module-effects (морал — зразок); `system-contract` тест (`lib/__tests__/system-contract.test.ts`) має пройти — подивитись його вимоги до `ability-install`.

- [ ] Тести: `breakConcentration` без `save` на кастера з концентрацією → ефекти касту зникли з усіх (через `sustain.drop`), лог `concentration.lost`; ціль без концентрації — no-op; із `save` і фіксованим `rng`: успіх — тримає, провал — втрачає. Тег: `concentrationCheck` з `saveDisadvantage {abilities:['constitution'], vsTags:['concentration']}` → `mode: 'disadvantage'`; той самий прапорець не впливає на звичайний Con-сейв заклинання; `saveDisadvantage` без `vsTags` — на обидва (регресія); `saveAdvantage vsTags concentration` → перевага. `stabilize`: помираючий (`isDying`, лічильники 1/2) → `stable: true`, лічильники 0; живий — без змін; `isEffectInSystem` для композиції без `deathsaves` → ефект пропущено (див. `ownership.ts`, тест як у Ч4 для `changeMorale`).
- [ ] Реалізація + `pnpm systems:index` + i18n.
- [ ] Commit `feat(abilities): breakConcentration, concentration save tag, stabilize (deathsaves)`.

### Task 8: UI — обмеження ходу для гравця й ДМ

**Files:**
- Create: `lib/utils/battle/view/turn-restrictions.ts`, `components/battle/turn/TurnRestrictionNotice.tsx`
- Modify: `lib/hooks/battle/usePlayerTurn.ts` (повернути `restrictions`), `components/battle/turn/MyTurnControls.tsx` (або `dock/TurnDock.tsx` — туди, де показуються підказки ходу; і ДМ, і гравець бачать той самий док), `messages/{uk,en}/battle.json`
- Test: `lib/utils/battle/view/__tests__/turn-restrictions.test.ts`, `components/battle/turn/__tests__/turn-restriction-notice.test.tsx` (`// @vitest-environment happy-dom`)

**Interfaces:**
```ts
export function turnRestrictionLines(p: BattleParticipant, participants: BattleParticipant[]): LogLine[];
```

**Decisions:**
- Рядки: `forcedAction` → `battle.turn.forced.<action>` з `{ source }` (ім'я джерела) і `{ direction }` для `wander` (переклад напрямку — наявні ключі `facing`/компаса, якщо є; інакше `battle.turn.direction.<d>`); `restrictedOnly(p)` → `battle.turn.restrictedOnly { list }`; маркер `action_or_bonus` → `battle.turn.actionOrBonus`; `one_attack` → `battle.turn.oneAttack`. Порожньо — компонент нічого не рендерить.
- `TurnRestrictionNotice` — `text-xs text-muted-foreground` смужка зі списком (як наявні підказки ходу; `useText` для `LogLine`). Логіка — у хуку/чистій функції, компонент лише рендерить.
- Кнопки дій окремо не перемикаються: примус і Slow виражені прапорцями (UI вже реагує); для Haste `restrictedOnly` — d20 `coreActionAvailability` уже повертає причину (Task 5), каст/здібності — 422 із сервера + рядок у смужці.

- [ ] Тести: `turnRestrictionLines` — без стану `[]`; `halt` → один рядок `forced.halt`; `flee` з джерелом → параметр `source` = ім'я; Haste після першої дії → `restrictedOnly`; Slow-маркери → два рядки. Компонент рендерить рядки й нічого при `[]`.
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle-ui): turn restriction notice (forced action, restricted extra action, slow)`.

### Task 9: Дані — джерела шаблонів SRD

**Files:**
- Modify: `scripts/srd/overrides/spells-riders.ts` (Command ~456, Confusion ~464, Power Word Stun ~442, Divine Word ~445), `scripts/srd/overrides/spells-utility.ts` (Confusion ~773 — **другий** запис Confusion; з'ясувати, який перекриває інший, і лишити одне джерело правди; Spare the Dying ~321), `scripts/srd/overrides/spells.ts` (Haste ~371, Slow ~424, Expeditious Retreat ~746, Sleet Storm ~1508, Earthquake ~1580), `scripts/srd/overrides/monster-actions.ts` (Incubus Nightmare ~241, + нові записи Cloud of Insects adult/ancient black dragon); згенеровані `data/templates/srd-5.2/*.json` через `pnpm srd:build`
- Test: `scripts/srd/__tests__/conditions-7b-overrides.test.ts`

**Decisions (дані):**
- **Command:** `chooseOne` з п'яти `grantAbility { target: 'targets', duration: rounds(1), ability: { id: 'command-<x>', name: 'Command: <X>', trigger: { event: 'turnStart' }, effects: [{ kind: 'forcedAction', action: <x>, target: 'self' }] } }` для `approach | drop | flee | prone (Grovel) | halt`. Прибрати `cond('prone',1)`/`cond('skip_action',1)`.
- **Confusion:** `resolution` як зараз (Wis save, сфера 10 фт); `spellEffects: [grantAbility { target: 'targets', duration: rounds(SPELL_DURATION), saveEnds: { ability: 'wisdom' }, markers: ['no_bonus_action','no_reaction'], ability: { id: 'confusion-behavior', name: 'Confusion', trigger: { event: 'turnStart' }, effects: [{ kind: 'randomOf', weights: [1,5,2,2], options: [forced('wander'), forced('halt'), forced('attackRandom'), forced('normal')] }] } }]`. Прибрати `berserk` і окремі `cond('no_bonus_action')`/`cond('no_reaction')`. Концентрація — як у заклинання (`sustain.tag` для носія — Ч1).
- **Haste:** замінити `modifyStat actionsPerTurn +1` на `grantAbility { target: 'targets', duration: rounds(10), ability: { id: 'haste-action', name: 'Haste', trigger: { event: 'turnStart' }, effects: [{ kind: 'grantAction', extraActions: 1, only: ['attack1','dash','disengage','hide','utilize'], target: 'self' }] } }`; наявну летаргію `effectExpired` (Ч1, `grants.ts`) не зламати — перевірити, що в Haste вона в окремому `grantAbility` і обидва співіснують.
- **Slow:** додати `modifyStat speed percent -50 rounds(10)`, `cond('no_reaction', 10)`, `cond('action_or_bonus', 10)`, `cond('one_attack', 10)` (маркери — механічні ключі `applyCondition`). AC/сейви −2 — як є (RAW: −2 до Dex-сейвів, зараз `savingThrow` усі — не чіпати, записати у звіт).
- **Expeditious Retreat:** `+ { kind: 'flag', flag: 'cunningAction', actions: ['dash'], duration: rounds(SPELL_DURATION) }`; `modifyStat speed +30` прибрати (RAW: Dash, не бонус швидкості) — **перевірити**, звідки +30 (якщо це навмисне наближення з P-аудиту, лишити й записати у звіт).
- **Sleet Storm:** окремий тригер (не спільний `pronePerSave`, ним користуються Grease/Earthquake): `{ save: { ability: 'dexterity' }, effects: [timed('prone'), { kind: 'breakConcentration' }] }` для `onEnter`/`onTurnStart`.
- **Earthquake:** до `spellEffects` додати `{ kind: 'breakConcentration', save: { ability: 'constitution' } }` (на каст; щоходові сейви кастера — поза обсягом).
- **Cloud of Insects (adult/ancient black dragon):** до наявних ефектів (шкода) додати `{ kind: 'flag', flag: 'saveDisadvantage', abilities: ['constitution'], vsTags: ['concentration'], duration: { rounds: 1 } }` (рядки поки що лише в згенерованому JSON — додати записи в `monster-actions.ts`, зберігши поточні `spellEffects`/`limits` з JSON).
- **Spare the Dying:** замість `narrative(...)` — ефекти з `targeting` дотику/15 фт (як зараз), `spellEffects: [{ kind: 'stabilize' }]`; перевірити, що ціль-помираючий проходить таргетинг (як Healing Word), інакше задати `targeting` `ally` з дозволом непритомних — подивитись Healing Word.
- **Incubus Nightmare:** `spellEffects: [{ kind: 'when', if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 }, then: [{ kind: 'applyCondition', condition: 'unconscious', duration: rounds(600), breakOnDamage: true, endsOn: ['allyHelp'] }], else: [strike('psychic')] }]`.
- **Power Word Stun:** `when hpAtMost 150 → cond('stunned', 99, 'constitution')`, `else → { kind: 'modifyStat', stat: 'speed', percent: -100, duration: rounds(1) }`.
- **Divine Word:** замінити `dealDamage killIfHpAtMost 20` + `deafened` на чотири `when` за порогами (≤20 — `dealDamage amount 0 killIfHpAtMost 20`; 21–30 — blinded+deafened+stunned 1 год; 31–40 — blinded+deafened 10 хв; 41–50 — deafened 1 хв) через `if: { type: 'all', conditions: [hpAtMost N, { type: 'not', condition: hpAtMost M }] }`. `then` ≤ 4 ефекти — вміщується.
- Імена наданих здібностей перекладаються через `spells/<slug>/spellEffects[i]…ability.name` (Ч1/Ч2) — після `srd:build` перевірити `data/templates/srd-5.2/i18n/uk.json` і, якщо треба, `pnpm template i18n`.
- `pnpm srd:build`, потім `pnpm template validate srd-5.2`.

- [ ] Тести (`conditions-7b-overrides.test.ts`, читають згенерований JSON і валідують `SpellEffectSchema`, як `conditions-overrides.test.ts` з 7a): Command — `chooseOne` з 5 `grantAbility`, кожна з `forcedAction`; Confusion — `randomOf.weights` `[1,5,2,2]`, `saveEnds` wisdom, маркери, без `berserk`; Haste — `grantAction.only` містить `attack1`, без `actionsPerTurn`; Slow — маркери `action_or_bonus`/`one_attack`; Expeditious Retreat — `cunningAction.actions ['dash']`; Sleet Storm — у тригері зони є `breakConcentration`; Grease — без нього (регресія); Earthquake — `breakConcentration.save.ability === 'constitution'`; Cloud of Insects ×2 — `saveDisadvantage.vsTags ['concentration']`; Spare the Dying — `stabilize`; Nightmare/Power Word Stun — `when` з `hpAtMost` 20/150; Divine Word — 4 `when`.
- [ ] Дані + `srd:build` + validate.
- [ ] Commit `feat(content): part 7b data (command, confusion, haste, slow, concentration, stabilize, hp gates)`.

---

### Task 10: Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`. Ратчети `system-imports`/`system-literals`/`i18n-exempt`/`cyrillic-comments` не ростуть.
2. Падіння — виправлення через Sonnet-агента з точним списком тестів; повторно лише `pnpm test:related`.
3. Фінальне Opus-рев'ю всієї гілки (фокус епіку + Review Focus цього плану); виправлення — Sonnet, без повторного рев'ю.
4. `verdicts.json` + `pnpm content:coverage` до/після (розділ «Coverage after Part 7b» у `coverage-after.md`). Очікувано: Command, Confusion → прибрати `FORCED_BEHAVIOR` (FULL, якщо інших ключів немає); Haste → прибрати `RESTRICTED_EXTRA_ACTION` (лишається `SPELL_END_TRIGGER`? — перевірити: летаргія вже є з Ч1); Expeditious Retreat → FULL; Slow → прибрати `ACTION_OR_BONUS_ONLY` (лишається `SAVE_MOD_BY_CREATURE_TYPE`); Sleet Storm → FULL; Earthquake → прибрати `CONCENTRATION_INTERACTION`; Cloud of Insects ×2 → FULL; Spare the Dying → FULL; Nightmare, Power Word Stun → прибрати `EFFECT_BRANCH_BY_TARGET_STATE`; Divine Word → прибрати `HP_THRESHOLD_TABLE` (лишається `TRAVEL_PLANAR`). Не змінюються: Fear, Eyebite, Dissonant Whispers, Compulsion, Irresistible Dance, Harpy Luring Song, Antipathy/Sympathy, Geas, Suggestion/Mass Suggestion, Modify Memory, Planar Binding, Shield Bash.
5. Документація:
   - `docs/architecture/abilities.md`: розділ «Примус, економіка, концентрація (Ч7b)» — `forcedAction` (лише `turnStart` носія, стан ходу, перший виграє, прапорці), `randomOf.weights`, `when` + `hpAtMost` (умова на кожну ціль; **Ч4 має перевикористати**, не вводити `if` на ефекті), `grantAction.only` і правило «останні N дій обмежені», маркери `action_or_bonus`/`one_attack`, `cunningAction.actions`, `breakConcentration`, тег `concentration` у `SAVE_SOURCE_TAGS` + `saveDisadvantage.vsTags`, `stabilize` (module-effect `deathsaves`), `grantAbility.saveEnds/markers`, `nestedEffects`.
   - `docs/architecture/battle.md`: пропуск ходу й авто-атака під примусом (`runBerserkTurn pick`), `directionalMoveBlock`, `applyBonusActionUsed` як єдина точка витрати bonus-дії, гейт `restrictedActionBlock` (точки виклику), нові поля `battleData` у `ParticipantState`.
   - `docs/STATUS.md`: запис «Епік «Покриття здібностей», частина 7b (`feat/ability-coverage-p7b`, ../dnd-tracker-conditions-b, 2026-12-01, НЕ змерджено, шаблони НЕ опубліковано)» з «Гейти», «Приріст FULL/PARTIAL/NONE», «Відкрито» (поза обсягом зі spec; `utilize` інертний; `wander` без авторуху; Slow: −2 на всі сейви, 25 % соматики, сейв щоходу; Fear/Luring Song потребують умови «носій має стан» на `self`); прибрати «Частина 7b (наступна сесія)» з запису 7a.
   - What's new: `lib/onboarding/whats-new.ts` (id `forced-actions`) + `whatsNew.forced-actions.{title,body}` у `messages/{uk,en}/whatsNew.json` (Command/Confusion виконуються самі, Haste/Slow обмежують дії, Sleet Storm ламає концентрацію, Spare the Dying стабілізує).
6. Живий прогін у браузері (Command Halt/Flee, Confusion 3 ходи, Haste друга дія, Slow, Spare the Dying) — лише за згодою власника; якщо не робився — так і записати в STATUS.
7. Merge/push/публікація шаблонів — лише після «так» власника; при мерджі `git mv` spec і план у `docs/archive/superpowers/`.
