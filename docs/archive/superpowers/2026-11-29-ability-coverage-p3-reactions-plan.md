# Покриття здібностей Ч3 — узагальнене вікно реакції. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають** (рішення власника): пишуть тести, `pnpm exec tsc` не обов'язковий; один повний `pnpm test:run` + tsc + eslint по змінених папках наприкінці робить контролер (Task 9). Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю.

**Goal:** реакція поза ходом, яку власник обирає в момент приводу (`hitAgainst` — влучання до шкоди, `damageTaken` — після шкоди) і яка може переграти дію: Shield/Parry перетворюють влучання на промах, Hellish Rebuke б'є кривдника.

**Architecture:** модель «запит + seed → повтор» (як crit choice / counter window). Гейт реакцій — третій підпикер `crit.react` поряд із `rider`/`negate`; на першому проході він записує перший привід з оферами, `runWithCritChoice` відкидає результат і відкриває `pendingChoice.shown.kind:'reaction'`; відповіді накопичуються в операції `counter-window`; після останньої відповіді/`expire` вихідна мутація повторюється з тим самим seed і `reactionChoices`, і гейт **виконує** обрані реакції інлайн (заклинання — `castSpell`, здібність — `runAbilityList`), а місце приводу переоцінює влучання через системний хук `combat.rejudgeHit`.

**Tech Stack:** TypeScript strict, Zod, Vitest, next-intl, TanStack Query.

**Spec:** `docs/archive/superpowers/2026-11-29-ability-coverage-p3-reactions.md` — прочитати перед задачею (розділи «Рішення» і «Тест-кейси»).

## Відхилення від spec

1. **`reactionOn` живе в `casting.reactionOn`** (JSON-колонка `casting`, поряд із вільним `casting.trigger`), а не окремим полем `SpellDefinitionSchema` — без міграції БД; читання `definition.casting?.reactionOn`.
2. **Без попередження валідатора:** `reactionOn` ігнорується рушієм, якщо `cost !== 'reaction'`; редактор показує поля лише для `cost === 'reaction'`.
3. **Пикер сам виконує реакції:** `crit.react(flow, info)` будує офери, записує паузу або виконує відповіді й повертає модифікатори захисту. Місце приводу лише викликає пикер і переоцінює влучання. Причина — цикл імпортів: `action-flow.ts` не може імпортувати `castSpell` (spell → auto-reaction → action-flow). Гейт реакцій — окремий `createReactionGate` (`lib/utils/battle/reaction/gate.ts`), який `runWithCritChoice` додає до пикера.
4. **`rejudgeHit` і для spell-атак:** `outcome.ts` теж кличе `combat.rejudgeHit`, а не пише `total >= AC` у ядрі (ядро не знає d20-правила).
5. **Подія виконання `{ type: 'reaction' }`:** обрана здібність запускається `runAbilityList` з новою `AbilityEvent` `reaction`; матчер тригера `reaction` матчить лише її, а цю подію емітить лише виконавець гейта — `runAbilities` на звичайних подіях тригер не стріляє.
6. **`rangeFt` / дальність:** `hitAgainst + whose:'ally'` — від реактора до атакованого союзника; `damageTaken` — від реактора до кривдника. Для заклинань — `targeting.range` до цілі касту.
7. **Ключ приводу** `react:${on}:${targetId}:${n}` лежить у `hidden.key` (не в `shown`).
8. **Дані юнітів:** механізму перевизначення здібностей юнітів SRD немає — додаємо `UNIT_ABILITY_OVERRIDES` у `scripts/srd/overrides/units.ts`.
9. **Редакція для гравців:** якщо всі офери — DM-ські, гравцям не йдуть `trigger.total/defense/damage` (як counter ховає `spell`), лише `dmDeciding: true`.
10. **`CritResume.critAnswered?: boolean`** — повтор після вікна реакції, коли crit-вибір ще не робився (`false`), дозволяє далі відкрити crit-паузу; відсутнє = як раніше (crit уже відповіли).
11. **Реакції вимкнено** в preview (`data.preview`), у під-касті counter window (`critPause === false`) і в інлайн-касті самої реакції (пикер без `react`) — без вкладених вікон.

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`. Системна поведінка — через `ruleSystemOf(rules)`.
- Кожен новий тригер/поле: Zod-схема + реєстр + редактор (field metas) + i18n `uk` і `en` + опис у summary (`describe`-сегменти).
- Нові поля JSONB лише опційні; старі рядки валідні й поводяться як раніше (Counterspell `interruptCast` і `kind:'counter'` — без змін).
- Стан бою змінюється лише в пайплайні `runBattleMutation`; відповіді — дельти; `snapshot` разом із `snapshotHash` (пайплайн робить сам).
- Імпорти лише `@/…`; цикли перевіряє `pnpm cycles` (type-only імпорти не рахуються); `lib/utils` не імпортує `lib/server`.
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; логіка — у хуках `lib/hooks/battle/`.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена (ESLint). Тести в сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`), серверні — `lib/server/battles/__tests__/mutations/fixtures.ts`.
- Дані — лише в джерелах шаблонів (`scripts/srd/overrides/*`, `scripts/templates/*`), генеровані `data/templates/srd-5.2/*.json` — через `pnpm srd:build`. Публікація на прод — лише після «так» власника.

## Review Focus

1. **Детермінізм повтору:** побудова оферів не споживає `rng`; на повторі все до точки приводу ідентичне (мультиатака: 1-ша атака та сама, Shield на 2-й) — тест у Task 5 (кейс 2).
2. **Без ланцюгів:** шкода від інлайн-реакції (Hellish Rebuke) не відкриває нового вікна реакції жертві — тест у Task 3.
3. **Реактор втратив право між паузою й повтором** (у тому ж вікні перша реакція вбила/знерухомила другого реактора, або той уже витратив реакцію) — відповідь мовчки пропускається, бій не падає — тест у Task 3.
4. **Відключення гравця:** `expire` після дедлайну → повтор без реакцій; раніше дедлайну → 422 з `retryAfterMs`; DM `closeAll` — тести в Task 5.
5. **WFRP-кампанія:** немає `rejudgeHit` → офери `hitAgainst` не будуються, Fate (`negate`) працює як раніше — тест у Task 4.

## Покриття «до» (main 879f3e631, `pnpm content:coverage`)

| шаблон | набір | всього | FULL | PARTIAL | NONE | UNREVIEWED |
|---|---|---|---|---|---|---|
| srd-5.2 | feats | 21 | 6 | 8 | 7 | 0 |
| srd-5.2 | monsterActions | 159 | 79 | 80 | 0 | 0 |
| srd-5.2 | spells | 340 | 87 | 146 | 107 | 0 |
| srd-5.2 | units | 331 | 0 | 0 | 171 (noteOnly 171) | 160 |
| grim-d100 | spells | 252 | 46 | 42 | 164 | 0 |
| grim-d100 | talents | 246 | 29 | 3 | 214 | 0 |
| grim-d100 | units | 80 | 0 | 0 | 0 | 80 |
| heroes-homm | skills | 120 | 116 | 2 | 2 | 0 |
| heroes-homm | spells | 54 | 53 | 0 | 1 | 0 |
| heroes-homm | units | 153 | 0 | 0 | 14 | 139 |

Вердикти зараз: `srd-2024_shield` PARTIAL `REACTION_RETROACTIVE`, `srd-2024_hellish-rebuke` PARTIAL `REACTION_TRIGGER_WINDOW`.

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/battle/reaction/types.ts` (new) | `ReactionTriggerInfo`, `ReactionOption`, `ReactionOffer`, `ReactionAnswer`, `ShownReaction`, `HiddenReaction`, `ReactionApplied` |
| `lib/utils/battle/reaction/offers.ts` (new) | `reactionOffers` — хто й чим може відреагувати |
| `lib/utils/battle/reaction/pending.ts` (new) | `asShownReaction`, `reactionPendingOf`, `openReactionWindow`, `redactReactionForPlayers`, `asTimedWindow` |
| `lib/utils/battle/reaction/execute.ts` (new) | `executeReactions` — інлайн-каст/здібність, витрата реакції |
| `lib/utils/battle/reaction/gate.ts` (new) | `createReactionGate` — ключі, запис паузи, виклик виконавця |
| `lib/utils/battle/reaction/hit-against.ts` (new) | `reactToHit` — спільний виклик для атаки зброєю і spell-атаки |
| `lib/utils/battle/counter/eligibility.ts` | експорт `slotLevelsFor`, узагальнений `usableGrant` |
| `lib/utils/battle/spell/slot.ts` | `slotKeyFor` (переїзд із `counter-window/deps.ts`) |
| `lib/utils/battle/crit-choice/{types,run-with-crit-choice}.ts` | `CritPicker.react`, `CritResume.reactionChoices/critAnswered`, пауза реакції |
| `lib/server/battles/reactions/load-reaction-spells.ts` (new) | підвантаження заклинань з `reactionOn` |
| `lib/server/battles/mutations/counter-window/reaction-window.ts` (new) | відповіді вікна `kind:'reaction'` і повтор |
| `lib/hooks/battle/use-reaction-window.ts` (new), `components/battle/counter/ReactionWindowDialog.tsx` (new) | клієнт |

---

### Task 1: Словник — тригер `reaction`, `casting.reactionOn`, хук `combat.rejudgeHit`

**Files:**
- Modify: `lib/utils/abilities/schema/triggers.ts`, `lib/utils/abilities/schema/kinds.ts` (`isActionScopedTrigger` ~173), `types/abilities.ts` (`AbilityEvent` ~62), `lib/utils/abilities/registry/triggers.ts`, `lib/utils/abilities/engine/core/events.ts`, `messages/{uk,en}/abilityRegistry.json`, `messages/{uk,en}/abilityEditor.json`
- Modify: `lib/utils/spells/model/schema.ts` (`SpellCastingTimeSchema` ~59), `components/spells/form/fields/SpellFormBasicFields.tsx` (блок `cost === 'reaction'` ~108), `messages/{uk,en}/spellEditor.json`
- Modify: `lib/utils/rules/systems/types-combat.ts` (`resolveAttack` ~399), `systems/d20/rules/attack/resolve.ts`, `systems/d20/index.ts` (~77)
- Test: `lib/utils/abilities/registry/__tests__/trigger-reaction.test.ts`, `lib/utils/spells/model/__tests__/reaction-on.test.ts`, `systems/d20/rules/attack/__tests__/rejudge-hit.test.ts`

**Interfaces (Produces):**
```ts
// schema/triggers.ts — new member of TriggerSchema
export const REACTION_ON = ['hitAgainst', 'damageTaken'] as const;
z.object({
    event: z.literal('reaction'),
    on: z.enum(REACTION_ON),
    whose: z.enum(['self', 'ally']).optional(),          // absent = self
    attackKind: z.enum(ATTACK_KINDS).optional(),         // hitAgainst only
    rangeFt: z.number().int().min(5).max(600).optional(),
})
// types/abilities.ts — new AbilityEvent member (emitted ONLY by the reaction executor, Task 3)
| { type: 'reaction'; on: 'hitAgainst' | 'damageTaken'; reactorId: string;
    actorId: string;   /* attacker / damage source */
    targetId: string;  /* the attacked / damaged participant */
    attackKind?: AttackType; damage?: number }
// spells/model/schema.ts
export const SpellReactionOnSchema = z.object({
    on: z.enum(REACTION_ON),
    whose: z.enum(['self', 'ally']).optional(),
    attackKind: z.enum(['melee', 'ranged']).optional(),
});
SpellCastingTimeSchema = z.object({ …existing, reactionOn: SpellReactionOnSchema.optional() });
export type SpellReactionOn = z.infer<typeof SpellReactionOnSchema>;
// types-combat.ts — optional member of the combat contract
/** Re-judges a hit after a reaction raised the defence; absent = hit-changing reactions are not offered */
rejudgeHit?(input: {
    total: number; critical: boolean; fumble: boolean;
    attackerId: string; target: BattleParticipant; participants: BattleParticipant[];
    attackerExtra?: StaticEffect[]; targetExtra?: StaticEffect[];
}): { isHit: boolean; defenseValue: number };
```

**Decisions:**
- `REACTION_ON` експортувати з `schema/kinds.ts` (як `ATTACK_KINDS`), щоб spells-схема імпортувала без циклу; якщо `schema/kinds.ts` тягне щось з spells — тримати константу в `lib/constants/battle.ts`.
- Реєстр `reaction`: група `incoming`; поля `on` (select), `whose` (select optional, опції `self`/`ally`), `attackKind` (`ATTACK_KIND` optional), `rangeFt` (number optional); `describe`: сегменти `summary.triggers.reactionAlly` (для `ally`) і `summary.triggers.rangeFt {n}`.
- Матчер: `e.type === 'reaction' && e.on === t.on && e.reactorId === id(o) && (!t.attackKind || t.attackKind === e.attackKind) && ((t.whose ?? 'self') === 'self' ? e.targetId === id(o) : e.targetId !== id(o))`.
- `events.ts`: `eventTargetIds` для `reaction` → `[e.targetId]`; `eventAttackKind` — `e.attackKind ?? null`; `eventDamage` — `e.damage`. `eventActorId` уже бере `actorId` (кривдник) — ціль `eventActor` = атакувальник.
- `isActionScopedTrigger`: `true` також для `t.event === 'reaction' && t.on === 'hitAgainst'` (Parry: `modifyStat armor` без `duration` = лише проти цієї атаки). Для `damageTaken` статичні ефекти без `duration` лишаються помилкою валідатора.
- d20 `rejudgeHit` (новий файл `systems/d20/rules/attack/rejudge.ts`): `defenseValue = getEffectiveArmorClass(target, participants, targetExtra)`; `guaranteed = findFlags(participants, attackerId, 'guaranteedHit', attackerExtra).length > 0`; `isHit = !fumble && (critical || guaranteed || total >= defenseValue)`. Підключити в `systems/d20/index.ts` поряд із `resolveAttack`. WFRP — не додавати.
- Редактор заклинання: під полем `reaction-trigger` три `SelectField`: «Привід» (`none`/`hitAgainst`/`damageTaken`; `none` прибирає `reactionOn`), «Чия атака» (`self`/`ally`, лише для `hitAgainst`), «Вид атаки» (`any`/`melee`/`ranged`, лише для `hitAgainst`). Зміна `cost` з `reaction` на інше — `reactionOn` прибрати з `casting`.
- i18n (обидві мови): `abilityRegistry.triggers.reaction.{label,hint,options.on.*,options.whose.*}`, `abilityRegistry.summary.triggers.{reactionAlly,rangeFt}`, `abilityEditor.fields.{on,rangeFt}` (точні шляхи — як у сусідніх `damageTaken`/`whose`), `spellEditor.basic.reactionOn.{label,none,hitAgainst,damageTaken,whose,self,ally,attackKind,any,melee,ranged}`.

- [ ] Тести: `TriggerSchema` приймає `{event:'reaction', on:'hitAgainst', whose:'ally', rangeFt:5}`, відкидає `on:'saveFailed'`; `triggerMatches` — збіг для реактора-цілі (self), немає для іншого учасника, `whose:'ally'` не матчить, коли `targetId === reactor`; `attackKind:'melee'` vs подія `ranged` → false; тригер `reaction` НЕ матчить подію `hit`/`damageTaken` (жодна звичайна подія його не стріляє); `isActionScopedTrigger` true для hitAgainst, false для damageTaken; схема здібності приймає `modifyStat armor flat 2` без duration з тригером hitAgainst. `SpellDefinitionSchema`: старий рядок без `reactionOn` валідний; `casting.reactionOn {on:'damageTaken'}` приймається; `readSpellDefinition` зберігає `reactionOn`. `rejudgeHit` d20: total 17 vs AC 15 + extra armor 5 → miss, defense 20; `critical: true` → hit; `fumble: true` → miss; `guaranteedHit` прапор атакувальника → hit.
- [ ] Реалізація + i18n обома мовами.
- [ ] Commit `feat(abilities): reaction trigger, spell casting.reactionOn, combat.rejudgeHit`.

### Task 2: Ядро реакцій — типи, офери, пауза, редакція

**Files:**
- Create: `lib/utils/battle/reaction/types.ts`, `lib/utils/battle/reaction/offers.ts`, `lib/utils/battle/reaction/pending.ts`
- Modify: `lib/utils/battle/counter/eligibility.ts` (експорт `slotLevelsFor`, `usableGrant`), `lib/utils/battle/spell/slot.ts` (+ `slotKeyFor`), `lib/server/battles/mutations/counter-window/deps.ts` (імпорт `slotKeyFor` замість локальної), `lib/utils/battle/counter/pending.ts` (`redactPendingForPlayers`)
- Test: `lib/utils/battle/reaction/__tests__/offers.test.ts`, `lib/utils/battle/reaction/__tests__/pending.test.ts`

**Interfaces (Produces):**
```ts
// types.ts
export type ReactionOn = 'hitAgainst' | 'damageTaken';
export interface ReactionTriggerInfo {
    on: ReactionOn;
    attackerId: string;           // attacker or damage source
    targetId: string;             // attacked / damaged participant
    attackKind?: AttackType;      // hitAgainst
    spellAttack?: boolean;        // hitAgainst from a spell attack
    total?: number; defense?: number; damage?: number;
}
export interface ReactionOption {
    id: string;                   // `spell:${spellId}` | `ability:${abilityKey}`
    kind: 'spell' | 'ability';
    spellId?: string; abilityKey?: string;
    grantKey?: string;
    slotLevels: number[];         // empty = grant, cantrip or ability
    label: string;                // spell or ability name as stored
}
export type ReactionAnswer = { optionId: string; slotLevel?: number } | 'pass';
export interface ReactionOffer { reactorId: string; dm: boolean; options: ReactionOption[]; answer?: ReactionAnswer }
export interface ShownReaction {
    kind: 'reaction'; windowId: string; actorId: string; deadline: string;
    trigger: Omit<ReactionTriggerInfo, 'spellAttack'>;
    offers: ReactionOffer[]; dmDeciding?: boolean;
}
export interface ChosenReaction { reactorId: string; optionId: string; slotLevel?: number }
export interface HiddenReaction {
    action: 'attack' | 'spell'; request: unknown; seed: number; serverRolls?: boolean;
    userId: string; isDM: boolean; key: string;
    reactionChoices: Record<string, ChosenReaction[]>;   // answered keys; [] = everyone passed
    critResume?: { choices: Record<string, number>; riderChoices?: Record<string, boolean>; negateChoices?: Record<string, boolean> };
}
export interface ReactionApplied { reacted: string[]; modifiers: Record<string, StaticEffect[]> }
// offers.ts
export interface ReactionOffersArgs {
    info: ReactionTriggerInfo; participants: BattleParticipant[];
    spells: ReadonlyMap<string, CastableSpell>;
    rules: Ruleset; map: BattleMapConfig | null | undefined; round: number; dmUserId: string | null;
}
export function reactionOffers(args: ReactionOffersArgs): ReactionOffer[];   // initiative order = participants order
// pending.ts
export interface ReactionPending { shown: ShownReaction; hidden: HiddenReaction }
export const asShownReaction: (raw: unknown) => ShownReaction | null;        // kind === 'reaction'
export const reactionPendingOf: (p: PendingChoice | null | undefined) => ReactionPending | null;
export function openReactionWindow(ctx: { participants; pending; userId; isDM }, args: {
    actorId: string; trigger: ReactionTriggerInfo; offers: ReactionOffer[];
    hidden: Omit<HiddenReaction, 'userId' | 'isDM'>; now: number;
}): MutationResult;                                       // like openCounterWindow, deadline = counterDeadline(now)
export function redactReactionForPlayers(shown: ShownReaction): ShownReaction;
/** Counter or reaction window: what the shared nudge needs */
export function asTimedWindow(raw: unknown): { windowId: string; deadline: string; actorId: string } | null;
// counter/eligibility.ts
export function slotLevelsFor(p: BattleParticipant, level: number): number[];
export function usableGrant(p: BattleParticipant, spell: { id: string; level: number },
    ctx: { round: number; participants: BattleParticipant[]; rules: Ruleset }): SpellGrant | undefined;
// spell/slot.ts
export function slotKeyFor(reactor: BattleParticipant, level: number): string | undefined;
```

**Decisions (`reactionOffers`):**
- Реактор `p`: `isActive(p)`, `reactionsOf(rules).blocker(p) === null`, `p.id !== attackerId`, атакувальник існує й активний, `!map || wallsAllowSight(map, p, attacker)` (реактор бачить кривдника).
- `hitAgainst` і в системі немає `ruleSystemOf(rules).combat.rejudgeHit` → `[]` одразу.
- `whose` (здібність або `reactionOn`): `self` ⇔ `p.id === targetId`; `ally` ⇔ `p.id !== targetId && p.side === target.side`. `damageTaken` — лише `self` (поле `whose: 'ally'` у damageTaken ігнорується → немає офера).
- `attackKind` фільтрує лише `hitAgainst` (`info.attackKind`).
- Відстань — хелпер `feetBetween(a, b, map, rules): number | null` (`footprintDistance(cellsOf…) * cellFeetOf(rules)`, `null` якщо немає мапи або хтось поза мапою = «в межах»). Здібність: `rangeFt` від реактора до `target` (ally) або до кривдника (damageTaken); без `rangeFt` для ally — 5 ft. Заклинання: ціль касту = реактор (`targeting.kind === 'self'`), атакований союзник (`whose:'ally'`) або кривдник (`damageTaken`); `targeting.range` від реактора до цілі касту.
- Варіанти-здібності: `resolvedAbilitiesOf(p)` з `trigger.event === 'reaction' && trigger.on === info.on`, `withinLimits(p, ability, round)`. `label = ability.name`.
- Варіанти-заклинання: `spells` з `definition.cost === 'reaction' && definition.casting?.reactionOn?.on === info.on`; джерело — як `offerFor` у counter: є грант на `spell.id` → `usableGrant` (інакше пропуск); інакше `knownSpells.includes(id)` і (`spell.level === 0` → `slotLevels: []`) або `slotLevelsFor(p, spell.level)` непорожній. `label = spell.name`.
- `dm = controlledByDm(p, dmUserId)`. Офер лише з непорожніми `options`. Побудова НЕ споживає `rng`.
- `redactReactionForPlayers`: відкинути `dm`-офери; якщо лишився хоч один DM-офер без відповіді — `dmDeciding: true`; якщо гравцям не лишилось жодного оферу — прибрати з `trigger` `total`, `defense`, `damage`. `redactPendingForPlayers` (counter/pending.ts) пробує counter, потім reaction (імпорт з reaction/pending — перевірити, що reaction/pending не імпортує counter/pending у відповідь; якщо цикл — перенести обидві функції в `lib/utils/battle/pipeline/public-pending.ts`).

- [ ] Тести (`reactionOffers`): Shield-кастер-ціль зі слотом 1 → офер `spell:shield`, `slotLevels [1,…]`; без слота → немає; грант Shield (юніт) з вичерпаним пулом → немає; реактор із `hasUsedReaction` → немає; incapacitated → немає; без видимості (стіна між реактором і атакувальником) → немає; Parry (`attackKind melee`) на ranged-атаку → немає, на melee → є; Protection `whose ally rangeFt 5`: союзник за 5 ft → є, за 10 ft → немає, сам атакований → немає; ворог атакованого → немає; Hellish Rebuke (`damageTaken`, `targeting.range 60`) кривдник за 60 ft → є, за 65 → немає; правила без `rejudgeHit` (WFRP fixture або `ruleSystemOf` stub) + `hitAgainst` → `[]`; два реактори → порядок як у `participants`; вичерпаний ліміт здібності (`limits.perRound 1` і вже використано) → немає. `pending`: `asShownReaction` не плутає counter/crit; `redactReactionForPlayers` ховає DM-офери і числа, коли гравцю нічого не лишилось; `asTimedWindow` повертає дані для counter і reaction, `null` для crit.
- [ ] Реалізація (counter-тести мають лишитись зеленими: `slotKeyFor`/`usableGrant` — лише переїзд/узагальнення сигнатури).
- [ ] Commit `feat(battle): reaction offers, reaction window pending and redaction`.

### Task 3: Гейт і виконавець реакцій, пауза в `runWithCritChoice`

**Files:**
- Create: `lib/utils/battle/reaction/execute.ts`, `lib/utils/battle/reaction/gate.ts`
- Modify: `lib/utils/battle/crit-choice/types.ts`, `lib/utils/battle/crit-choice/run-with-crit-choice.ts`, `systems/d20/server/battle/crit-choice-mutation.ts`, `systems/wfrp/server/battle/fate-reaction-mutation.ts`, `messages/{uk,en}/battleLog.json`
- Test: `lib/utils/battle/reaction/__tests__/gate.test.ts`, `lib/utils/battle/reaction/__tests__/execute.test.ts`, `lib/utils/battle/crit-choice/__tests__/run-with-reaction.test.ts`

**Interfaces:**
- Consumes: Task 2 типи, `reactionOffers`, `openReactionWindow`, `slotKeyFor`; Task 1 подія `reaction`.
- Produces:
```ts
// crit-choice/types.ts (type-only imports of ActionFlow and reaction types are fine for `pnpm cycles`)
export type ReactionPicker = (flow: ActionFlow, info: ReactionTriggerInfo) => ReactionApplied | undefined;
export type CritPicker = { (info: CritTriggerInfo): CriticalEffect | undefined; rider?: RiderPicker; negate?: NegatePicker; react?: ReactionPicker };
export interface CritResume { …existing; reactionChoices?: Record<string, ChosenReaction[]>; critAnswered?: boolean }
export interface CritPendingHidden { …existing; reactionChoices?: Record<string, ChosenReaction[]> }
// gate.ts
export interface HeldReaction { key: string; info: ReactionTriggerInfo; offers: ReactionOffer[] }
export function createReactionGate(opts: {
    spells: ReadonlyMap<string, CastableSpell>;
    choices?: Record<string, ChosenReaction[]>;
    dmUserId: string | null;
}): { react: ReactionPicker; held(): HeldReaction | null };
/** Picker copy without `react`: inline reaction casts never open a nested window */
export function withoutReaction(crit: CritPicker | undefined): CritPicker | undefined;
// execute.ts
export function executeReactions(flow: ActionFlow, args: {
    info: ReactionTriggerInfo; offers: ReactionOffer[]; chosen: ChosenReaction[];
    spells: ReadonlyMap<string, CastableSpell>;
}): ReactionApplied;
// run-with-crit-choice.ts — new option
reactions?: { spells: ReadonlyMap<string, CastableSpell> };   // absent = reactions disabled
```

**Decisions (гейт):**
- `react(flow, info)`: лічильник `n` на `${info.on}:${info.targetId}` інкрементується на КОЖЕН виклик (до побудови оферів); `key = react:${on}:${targetId}:${n}`. Офери — `reactionOffers({ info, participants: flow.ps, spells, rules: flow.ctx.rules, map: flow.ctx.map, round: flow.ctx.round, dmUserId })`. Порожньо → `undefined`. `choices[key] === undefined` → якщо `held` ще порожній, записати `{ key, info, offers }`; повернути `undefined` (дія йде далі як без реакції). Інакше → `executeReactions(flow, { info, offers, chosen: choices[key], spells })`.
- `withoutReaction`: `Object.assign((i) => crit(i), { rider: crit.rider, negate: crit.negate })`.

**Decisions (виконавець):** для кожного оферу в порядку `offers` (ініціатива), для якого є `chosen` з тим самим `reactorId`:
- Перевірка на момент виконання: реактор існує, `isActive`, `reactionsOf(rules).blocker === null`; `option = offer.options.find(o => o.id === chosen.optionId)`; інакше — пропуск без помилки (Review Focus 3).
- `kind:'ability'`: `ability = resolvedAbilitiesOf(reactor).find(a => a.key === option.abilityKey)`; `r = runAbilityList(flow.ps, reactorId, [ability], { type:'reaction', on, reactorId, actorId: info.attackerId, targetId: info.targetId, attackKind: info.attackKind, damage: info.damage }, { ...flow.ctx, depth: (flow.ctx.depth ?? 0) + 1, crit: withoutReaction(flow.ctx.crit) })`; злити `participants/messages/summons` у flow, `actionModifiers` — у `modifiers`; якщо `r.fired.length === 0` — не рахувати як реакцію. Інакше реактор отримує `actionFlags.hasUsedReaction = true`. Лог `battleLog.reaction.ability { reactor, ability }`.
- `kind:'spell'`: `spell = spells.get(option.spellId)`; ціль касту — як у Task 2 (self / атакований союзник / кривдник); слот: `option.slotLevels` непорожній → `level = chosen.slotLevel ∈ slotLevels ? chosen.slotLevel : slotLevels[0]`, `slotKey = slotKeyFor(reactor, level)` (немає → пропуск), `castLevel = level`; грант → `grant` з `reactor.spellcasting.grants` за `option.grantKey`. Кубики — як у `auto-reaction.ts`: `casterSpellDice(reactor, { dice, groupId, level, dieSides, upcastDice }, rules, castLevel)` + `rollDiceList(…, flow.ctx.rng)`. `castSpell({ caster, spell, targetIds, allParticipants: flow.ps, currentRound: flow.ctx.round, battleId: 'reaction', diceRolls, dice, slotKey, castLevel, grant, rng: flow.ctx.rng, crit: withoutReaction(flow.ctx.crit), map: flow.ctx.map, rules: flow.ctx.rules })`; `success` → `flow.ps = allParticipantsUpdated`, повідомлення `battleLog.reaction.cast { reactor, spell }` + `result.messages`, `summons`. Реакцію й слот списує сам `castSpell` (`spendCastEconomy`/`spendCastCost`, `cost:'reaction'`).
- `reacted` — id реакторів, які справді відреагували.

**Decisions (`runWithCritChoice`):**
- Якщо `opts.reactions`: `reaction = createReactionGate({ spells, choices: opts.resume?.reactionChoices, dmUserId: ctx.meta.dmUserId ?? (ctx.isDM ? ctx.userId : null) })`, `pick = Object.assign(gate.pick, { react: reaction.react })`.
- Після `opts.run`: `critAnswered = !!opts.resume && opts.resume.critAnswered !== false`.
  1. `held = reaction?.held()` → `openReactionWindow(ctx, { actorId: opts.actorId, trigger: held.info, offers: held.offers, hidden: { action, request, seed, serverRolls, key: held.key, reactionChoices: opts.resume?.reactionChoices ?? {}, ...(critAnswered && { critResume: { choices, riderChoices, negateChoices } }) }, now: Date.now() })` — пріоритет над crit-паузою.
  2. `critAnswered` → результат із `pendingChoice: null` (як зараз для `resume`).
  3. Інакше наявна логіка crit/rider/negate-паузи; у `hidden` додати `...(opts.resume?.reactionChoices && { reactionChoices })`. Без паузи: `opts.resume ? { …result, scene: { …, pendingChoice: null } } : result`.
- `crit-choice-mutation.ts` і `fate-reaction-mutation.ts`: у `resume` додати `reactionChoices: pending.hidden.reactionChoices` (системний код читає лише ядровий тип — ратчети не ростуть).
- i18n `battleLog.reaction.{cast,ability,turnedMiss,passed,expired,replayFailed}` обома мовами (`turnedMiss`: «{target}: реакція — атака {attacker} промахується ({total} проти {defense})»).

- [ ] Тести (гейт/виконавець на `ActionFlow` з `makeParticipant`): без відповіді — `held()` повертає перший привід, другий привід не перезаписує; ключі `:0`, `:1` для двох приводів однієї цілі; `choices[key] = []` → нічого не виконано, `held()` null; Parry-здібність → `modifiers[reactorId]` містить `armor +2`, реакція витрачена, ліміт записано; Shield-заклинання зі слотом 1 → ефект `armor +5` на реакторі, слот 1 списано, `hasUsedReaction`; Review Focus 3 — два вибори, перший реактор (здібність `dealDamage` на іншого реактора) вбиває/знерухомлює другого → другий пропущений без винятку; Review Focus 2 — Hellish Rebuke з `withoutReaction`: шкода кривдникові не викликає `react` (шпигун на пикері = 0 викликів); `rng` не споживається побудовою оферів (той самий `rng()` після `react` без відповіді). `runWithCritChoice`: офер без відповіді → `pendingChoice.shown.kind === 'reaction'`, учасники = `ctx.participants`, `hidden.key`, `hidden.seed`; resume з `reactionChoices` і новим невідповіданим приводом → нове вікно з накопиченими `reactionChoices`; resume з `critAnswered: false` + crit-тригери + `enabled` → crit-пауза з `hidden.reactionChoices`; resume з `critAnswered` без нових приводів → `pendingChoice: null`; без `opts.reactions` поведінка як раніше (наявні тести `run-with-crit-choice.test.ts` не змінювати).
- [ ] Реалізація + i18n.
- [ ] Commit `feat(battle): reaction gate and executor in the crit-choice replay`.

### Task 4: Місця приводу — атака зброєю, spell-атака, шкода

**Files:**
- Create: `lib/utils/battle/reaction/hit-against.ts`
- Modify: `lib/utils/battle/attack/process/run.ts` (`processAttack` після `judge`, ~140), `lib/utils/battle/spell/cast/outcome.ts` (`resolveSpellAttack` після обчислення `crit`, ~181), `lib/utils/battle/common/action-flow.ts` (`applyFlowDamage`, ~68-105)
- Test: `lib/utils/battle/reaction/__tests__/hit-against.test.ts`, `lib/utils/battle/attack/__tests__/reaction-hit-against.test.ts`, `lib/utils/battle/spell/__tests__/spell-attack-reaction.test.ts`, `lib/utils/battle/common/__tests__/damage-taken-reaction.test.ts`

**Interfaces (Produces):**
```ts
// hit-against.ts — no castSpell import (cycle guard): calls the picker and the system hook only
export function reactToHit(flow: ActionFlow, args: {
    attackerId: string; targetId: string; attackKind: AttackType; spellAttack?: boolean;
    total: number; defense: number; fumble: boolean;
    attackerExtra?: StaticEffect[]; targetExtra?: StaticEffect[];
}): { isHit: boolean; defense: number } | null;   // null = no reaction happened, keep the original verdict
```
- Логіка: `rejudge = ruleSystemOf(flow.ctx.rules).combat.rejudgeHit`; `!rejudge || !flow.ctx.crit?.react` → `null`. `applied = flow.ctx.crit.react(flow, { on:'hitAgainst', attackerId, targetId, attackKind, spellAttack, total, defense })`; `!applied?.reacted.length` → `null`. Інакше `r = rejudge({ total, critical: false, fumble, attackerId, target: getP(flow, targetId), participants: flow.ps, attackerExtra, targetExtra: [...(targetExtra ?? []), ...(applied.modifiers[targetId] ?? [])] })`; `!r.isHit` → `flow.messages.push(textRef('battleLog.reaction.turnedMiss', …))`; повернути `{ isHit: r.isHit, defense: r.defenseValue }`.

**Decisions:**
- `run.ts`: `judged` → `let isHit/targetAC`; одразу після `judge()` — якщо `isHit && !attackRoll.isCritical` → `reactToHit(flow, { attackerId, targetId, attackKind: attackKindOf(attack.type), total: attackRoll.totalAttackValue, defense: targetAC, fumble: attackRoll.isCriticalFail, attackerExtra: actionModifiers[attackerId], targetExtra: actionModifiers[targetId] })`; результат перезаписує `isHit`/`targetAC` ДО `spendRidersOnMiss` і вибору `missHandler` (промах після реакції йде звичайною гілкою `handleMiss` → подія `miss` Ч2). Захист реакції (Parry) у `modifiers` діє лише на цю атаку; Shield — таймовий ефект, уже у `flow.ps`, діє й на наступні атаки.
- `outcome.ts`: після `const crit = …` — якщо `hit && !crit` → `reactToHit(flow, { attackerId: caster.id, targetId: id, attackKind: attackKindOf(pseudoAttack.type), spellAttack: true, total, defense: ac, fumble, targetExtra: state.actionModifiers[id] })`; далі по функції використовувати `finalHit`/`finalAc` замість `hit`/`ac` (`state.attacks.push`, текст `line`, гілка `!hit` → `halfOnMiss`/подія `miss`).
- `applyFlowDamage`: після `fireNested(…damageTakenEvent…)` — якщо `(flow.ctx.depth ?? 0) === 0 && actorId && actorId !== before.basicInfo.id && dealt > 0` (`dealt = hpPool(before) - hpPool(after)`, вже обчислюється) → `flow.ctx.crit?.react?.(flow, { on:'damageTaken', attackerId: actorId, targetId: before.basicInfo.id, damage: dealt })` (результат ігнорується — нічого не переграє). Перевірити, що виклики `applyFlowDamage` у `hit.ts`, `spell/cast/effects.ts`, `miss.ts` передають `actorId` (Ч2 мала це зробити); `thorns.ts` — як є.
- Атаки поза ходом (`resolveOffTurn`, OA/readied) пикера не мають — офер не з'явиться (spec «Не робимо»); нічого не міняти.

- [ ] Тести (фейковий `crit` з `react`-шпигуном, що повертає задані `ReactionApplied`; `rules` d20): влучання 17 проти AC 15, `react` дає `modifiers[target] = armor +5` → промах, `handleMiss`, подія `miss`, шкоди немає; крит → `react` не викликано (кейс 8); атака без `crit.react` → поведінка як раніше; Parry-модифікатор лише в цій атаці (друга `processAttack` на тій самій цілі бачить базовий AC); Review Focus 5 — WFRP-правила (без `rejudgeHit`) → `react` не викликано, `crit.negate` викликається як раніше; spell-атака: влучання → `react` з `spellAttack: true`, промах після реакції → `halfOnMiss` половина шкоди; `applyFlowDamage` з `actorId` → `react` з `on:'damageTaken'`, `damage` = фактична втрата HP; з `depth: 1` → не викликано (кейс 7); `actorId: null` → не викликано; шкода 0 → не викликано.
- [ ] Реалізація.
- [ ] Commit `feat(battle): hitAgainst and damageTaken reaction sites`.

### Task 5: Сервер — підвантаження заклинань, мутації, вікно реакції в `counter-window`

**Files:**
- Create: `lib/server/battles/reactions/load-reaction-spells.ts`, `lib/server/battles/mutations/counter-window/reaction-window.ts`
- Modify: `lib/server/battles/mutations/attack/attack-mutation.ts` (`runWithCritChoice` ~194), `lib/server/battles/mutations/spell/spell-mutation.ts` (~226), `lib/server/battles/mutations/spell/cast-types.ts` (`SpellMutationDeps.loadSpells?`), `lib/server/battles/mutations/counter-window/{counter-window-mutation,deps,answer}.ts`, `lib/schemas/battles.ts` (`counterWindowSchema` ~645), `lib/utils/battle/pipeline/run-battle-mutation/guard.ts` (~184), `lib/utils/battle/participant/reassign-controller.ts` (`retargetPendingChoice` ~40)
- Test: `lib/server/battles/__tests__/mutations/reaction-window.test.ts`, `lib/server/battles/__tests__/mutations/reaction-scenarios.test.ts`, `lib/server/battles/reactions/__tests__/load-reaction-spells.test.ts`, `lib/utils/battle/participant/__tests__/reassign-reaction.test.ts`

**Interfaces:**
- Consumes: Task 2 `reactionPendingOf`, `ReactionPending`, `ChosenReaction`; Task 3 `runWithCritChoice({ reactions })`, `CritResume.reactionChoices/critAnswered`.
- Produces:
```ts
// load-reaction-spells.ts
export async function loadReactionSpells(
    participants: BattleParticipant[], rules: Ruleset,
    load: (ids: string[]) => Promise<Spell[]>
): Promise<Map<string, CastableSpell>>;
// candidates: isActive && blocker null && (knownSpells || grants); no candidates → no load call;
// keep rows whose toCastableSpell(row).definition has cost 'reaction' && casting?.reactionOn
// schemas/battles.ts — new member of counterWindowSchema
z.object({ action: z.literal('reaction'), windowId: counterWindowIdSchema, reactorId: z.string().min(1),
           optionId: z.string().min(1).max(200), slotLevel: z.number().int().min(1).max(9).optional() })
// deps.ts
export type AttackRunner = (ctx: BattleMutationContext, body: AttackBody, resume: CritResume,
    replay: { serverRolls?: boolean }) => Promise<MutationResult>;
CounterWindowDeps { …existing; attack?: AttackRunner }   ResolvedDeps { …existing; attackRunner: AttackRunner }
// reaction-window.ts
export function reactionWindow(deps: ResolvedDeps, ctx: BattleMutationContext,
    pending: ReactionPending, body: CounterWindowBody): Promise<MutationResult> | MutationResult;
```

**Decisions:**
- `attack-mutation.ts`: перед `runWithCritChoice` — `spells = await loadReactionSpells(participants, ctx.meta.rules, (ids) => deps.loadSpells(ctx.scene.campaignId, ids))`; передати `reactions: { spells }`.
- `spell-mutation.ts`: `reactions: !data.preview && options.critPause !== false ? { spells: await loadReactionSpells(order, rules, (ids) => (deps.loadSpells ?? defaultLoadSpells)(campaignId, ids)) } : undefined`; `defaultDeps.loadSpells` = `getCachedSpells` + фільтр за `ids` (кеш — без зайвого egress). Тести без `loadSpells` у deps → заклинань-реакцій немає, здібності-реакції працюють.
- `counter-window-mutation.ts`: спершу `reactionPendingOf(ctx.scene.pendingChoice)`; збіг `windowId` → `reactionWindow(resolved, ctx, pending, body)`; інакше наявна гілка counter. `resolved.attackRunner = deps.attack ?? ((c, b, r, replay) => createAttackMutation(undefined, replay)(c, b, r))`. `EXPIRE_SKEW_MS` експортувати з `answer.ts`.
- `reactionWindow`:
  - `closeAll`: лише DM (`BattleAccessError 403 DM_ONLY`); усі без відповіді → `'pass'`; `replay`.
  - `expire`: `wait = Date.parse(deadline) - deps.now()`; `wait > EXPIRE_SKEW_MS` → `BattleRuleError('action_rejected', COUNTER_WINDOW_OPEN, { retryAfterMs: wait })`; інакше всі без відповіді → `'pass'`, подія `systemEvent battleLog.reaction.expired`, `replay`.
  - `pass` / `reaction`: офер за `reactorId` без відповіді, реактор існує — інакше `stale()`. `pass`: `!ctx.isDM && !controls` → `forbidden()`; лог `battleLog.reaction.passed` для не-DM офера. `reaction`: `offer.dm ? !ctx.isDM : !controls` → `forbidden()`; `optionId` не з `offer.options` → `stale()`; `slotLevel` заданий і не в `option.slotLevels` → `BattleRuleError('action_rejected', SLOT_MISSING)`; відповідь `{ optionId, slotLevel? }`.
  - `counter`/`react` у вікні реакції → `stale()`.
  - Не всі відповіли → `{ participants, pending, events, scene: { pendingChoice: next } }` (DM/гравці бачать оновлений список); усі → `replay`.
- `replay(deps, ctx, pending, events)`: `chosen = offers.flatMap(o => o.answer && o.answer !== 'pass' ? [{ reactorId, ...o.answer }] : [])`; `resume = { seed, choices: critResume?.choices ?? {}, riderChoices: critResume?.riderChoices, negateChoices: critResume?.negateChoices, reactionChoices: { ...hidden.reactionChoices, [hidden.key]: chosen }, critAnswered: !!hidden.critResume }`; `requester = { ...ctx, userId: hidden.userId, isDM: hidden.isDM }`; `attack` → `deps.attackRunner(requester, request, resume, { serverRolls })`, `spell` → `deps.spellRunner({ serverRolls })(requester, request, resume)`. Результат: `events: [...events, ...replayed.events]`, `scene.pendingChoice = replayed.scene?.pendingChoice ?? null`. `BattleRuleError`/`BattleAccessError` повтору → події + `systemEvent battleLog.reaction.replayFailed`, `pendingChoice: null` (як `close()` у counter).
- `guard.ts`: текст помилки `COUNTER_WINDOW_OPEN` і для `reactionPendingOf` (вікно реакції блокує інші дії так само).
- `retargetPendingChoice`: для `asShownReaction` — офери переданих реакторів стають `dm: true` (як для counter); `hidden.userId === userId` → `dmUserId`, `isDM: true` (як наявна логіка для counter; повторити її для reaction).
- Дельта: `publicPending` + `redactPendingForPlayers` (Task 2) уже покривають `pendingChoice`; змін у `client-delta.ts` не потрібно — перевірити тестом.

- [ ] Тести `reaction-window.test.ts` (фікстури з `counter-window-mutation.test.ts`; `now` інжектований): `pass` одного з двох → вікно відкрите, офер має `answer:'pass'`, `pendingChoice` у дельті; `pass` чужого реактора гравцем → 403; DM `pass` за гравця → ok; `reaction` гравцем на DM-офер → 403; невідомий `optionId` → 409 stale; `slotLevel` поза `slotLevels` → 422; `expire` до дедлайну → 422 з `retryAfterMs` (кейс 6), після → повтор без реакцій; `closeAll` гравцем → 403, DM → повтор; застарілий `windowId` → 409; дія `counter` у вікні реакції → 409; дельта гравцеві не містить DM-оферів (кейс 9).
- [ ] Тести `reaction-scenarios.test.ts` (повний цикл: мутація атаки/закляття → вікно → відповідь → повтор; `rng`/seed детерміновані, `serverRolls: true`):
  1. Shield: атака 17 проти AC 15 → вікно (`trigger.total 17`, `defense 15`) → `reaction spell:shield slotLevel 1` → той самий кидок, промах, ефект +5 на кастері, слот 1 і реакція витрачені; наступна атака того ж раунду бачить AC 20.
  2. Мультиатака (2 атаки, Shield лише на 2-й, бо 1-ша промахується за кидком або кастер `pass`): HP/лог 1-ї атаки на повторі ідентичні першому проходу (Review Focus 1).
  3. Parry (юніт, melee): +2 лише проти цієї атаки; ranged-атака — вікна немає.
  4. Реактор без реакції / без слота / поза дальністю — атака проходить одразу без `pendingChoice`.
  5. Два реактори (Shield-кастер-ціль і Protection-союзник за 5 ft): обидва в `offers`; `pass` одного не закриває вікно; після відповіді другого — повтор, реакції в порядку ініціативи.
  6. `expire`/`closeAll` — у `reaction-window.test.ts`.
  7. Hellish Rebuke: удар по кастеру → вікно `on:'damageTaken'` (`trigger.damage` = втрата HP) → каст у кривдника, шкода вогнем, слот і реакція списані.
  8. Крит → вікна немає; spell-атака (Fire Bolt) → вікно є.
  9. — у `reaction-window.test.ts`.
  10. Заклинання `cost:'reaction'` без `reactionOn` (Counterspell) — вікна реакції немає; наявні counter-тести не змінюються й лишаються зеленими.
  11. `critChoiceByDm: true` + крит-провал на 2-й атаці мультиатаки + Shield-офер на 1-й: спершу вікно реакції, після відповіді — crit-пауза з `hidden.reactionChoices`; crit-вибір → фінальний результат містить і промах від Shield, і обраний ефект крита; повторний прогін тих самих відповідей дає той самий результат.
- [ ] Тести `load-reaction-spells.test.ts`: немає кандидатів → `load` не викликано; повертає лише `cost reaction` + `reactionOn`. `reassign-reaction.test.ts`: офер переданого реактора стає `dm: true`.
- [ ] Реалізація.
- [ ] Commit `feat(battle): reaction window operation and attack/spell wiring`.

### Task 6: Клієнт — хук, діалог, банер, nudge

**Files:**
- Create: `lib/hooks/battle/use-reaction-window.ts`, `components/battle/counter/ReactionWindowDialog.tsx`
- Modify: `lib/hooks/battle/use-counter-window.ts` (`useCounterNudge` на `asTimedWindow`), `lib/hooks/battle/index.ts` (barrel), `components/battle/counter/CounterWindowBanner.tsx`, `components/battle/scene/BattleScreen.tsx` (~243, ~258), `messages/{uk,en}/battle.json`
- Test: `lib/hooks/battle/__tests__/reaction-window-view.test.ts`

**Interfaces (Produces):**
```ts
export interface ReactionOfferView {
    offer: ReactionOffer; name: string;
    canReact: boolean;        // offer.dm ? viewer.isDM : mine
    passForPlayer: boolean;   // viewer.isDM && !offer.dm && !mine
}
/** Pure part, unit-tested without React */
export function reactionOfferViews(shown: ShownReaction | null, viewer: { userId?: string | null; isDM: boolean; readOnly?: boolean },
    controlledBy: (id: string) => string | undefined, nameOf: (id: string) => string): ReactionOfferView[];
export function useReactionWindow(): {
    window: ShownReaction | null; isDM: boolean; attacker: string; target: string;
    secondsLeft: number; offers: ReactionOfferView[]; isPending: boolean;
    react(offer: ReactionOffer, optionId: string, slotLevel?: number): void;
    pass(offer: ReactionOffer): void; closeAll(): void;
};
```

**Decisions:**
- Хук повторює `useCounterWindow`: `asShownReaction(battle.pendingChoice)`, `useNow(250, open)`, `secondsLeft` з `COUNTER_WINDOW_MS`, мутації через `actions.counterWindow.mutate({ ...body, windowId })` (наявний `useCounterWindowOp` — нової api-функції не треба, змінилась лише схема тіла).
- `useCounterNudge` → бере `asTimedWindow(battle.pendingChoice)` замість `asShownCounter` (працює для обох вікон; `actorId` — ініціатор дії, у нього `delay 0`). Монтується один раз (у `CounterWindowDialog`) — у `ReactionWindowDialog` НЕ викликати вдруге.
- `ReactionWindowDialog` (структура як `CounterWindowDialog`): `ResponsiveDialog` `hud`, `dismissible={false}`; заголовок `battle.reactionWindow.title`; опис: `hitAgainst` → `describeHit {attacker, target, total, defense}` (без чисел, якщо їх прибрала редакція → `describeHitPlain`), `damageTaken` → `describeDamage {attacker, target, damage}` / `describeDamagePlain`; таймер; рядок на офер: ім'я, варіанти (radio-кнопки або `SelectField` з `option.label`), `SelectField` слота для варіанта зі `slotLevels.length > 1`, кнопки «Без реакції» (`pass`/`passForPlayer`) і «Реагувати» (лише `canReact`); футер DM — «Закрити вікно» (`closeAll`).
- Банер: `CounterWindowBanner` показує й вікно реакції, коли `offers` глядача порожні (`bannerReaction` / `bannerReactionDm` при `dmDeciding`).
- `BattleScreen.tsx`: `<ReactionWindowDialog />` поряд із `<CounterWindowDialog />`.
- i18n `battle.reactionWindow.{title,describeHit,describeHitPlain,describeDamage,describeDamagePlain,option,slot,slotLevel,react,pass,passForPlayer,closeAll}` + `battle.counterWindow.{bannerReaction,bannerReactionDm}` обома мовами. Слово «AC/КЗ» у текстах не вживати (ядро не називає системних термінів): «{total} проти {defense}».

- [ ] Тести (`reactionOfferViews`, node-середовище): гравець бачить лише свої не-DM офери з відповіддю `undefined`; DM бачить усі, `passForPlayer` для гравцевих; `readOnly` → `[]`; відповіданий офер прихований.
- [ ] Реалізація.
- [ ] Commit `feat(battle-ui): reaction window dialog`.

### Task 7: Дані — джерела шаблонів SRD (+ звірка Grim/HOMM)

**Files:**
- Modify: `scripts/srd/overrides/spells-riders.ts` (`srd-2024_shield` ~187), `scripts/srd/overrides/spells.ts` (Hellish Rebuke — новий запис), `scripts/srd/overrides/units.ts` (+ `UNIT_ABILITY_OVERRIDES`), `scripts/srd/convert/units.ts` (застосування після збирання `abilities`, перед поверненням рядка ~644), `scripts/srd/overrides/race-choices.ts` (`OPTION_ABILITIES`, якщо є `goliath:storm-giant`), згенеровані `data/templates/srd-5.2/{spells,units,races}.json` + `i18n/uk.json` через `pnpm srd:build`
- Test: `scripts/srd/__tests__/reaction-overrides.test.ts`

**Interfaces (Produces):**
```ts
// scripts/srd/overrides/units.ts
export const UNIT_ABILITY_OVERRIDES: Record<string /* unit pk */,
    Record<string /* ability id */, Partial<Pick<Ability, 'name' | 'trigger' | 'effects' | 'limits'>>>>;
// convert/units.ts: abilities = abilities.map(a => ({ ...a, ...UNIT_ABILITY_OVERRIDES[row.pk]?.[a.id] }))
```

**Decisions (дані — як у spec, розділ «Дані»):**
- Shield: `casting: { text, trigger /* скопіювати наявні з spells.json */, reactionOn: { on: 'hitAgainst' } }`; ефекти без змін. Hellish Rebuke: `casting: { …наявні, reactionOn: { on: 'damageTaken' } }`. Перевірити, як оверрайд зливає `casting` (заміна об'єкта vs злиття) — не загубити `trigger`/`text`.
- Parry ×8 (`id` здібності — як у `units.json`): `{ name: 'Parry', trigger: { event: 'reaction', on: 'hitAgainst', attackKind: 'melee' }, effects: [{ kind: 'modifyStat', stat: 'armor', flat: N }] }` — bandit-captain 2, erinyes 4, gladiator 3, knight 2, marilith 5, warrior-veteran 2, noble 2; pirate-captain `riposte` → `name: 'Riposte'`, +3.
- Shield Guardian `protection`: `{ trigger: { event: 'reaction', on: 'hitAgainst', whose: 'ally', rangeFt: 5 }, effects: [{ kind: 'modifyStat', stat: 'armor', flat: 5, target: 'eventTarget' }] }`.
- Mummy Lord `whirlwind-of-sand`: `{ trigger: { event: 'reaction', on: 'hitAgainst' }, effects: [{ kind: 'modifyStat', stat: 'armor', flat: 2 }, { kind: 'note', text: <телепорт/осліплення> }] }` (PARTIAL).
- Black Pudding `black-pudding-split`: `{ name: 'Split (Reaction)' }` (виправлення назви; механіка не змінюється).
- Lich/Mage/Archmage `protective-magic` — без змін у здібності: Shield у гранті + `reactionOn` дає офер автоматично; тест перевіряє, що грант Shield є в `spellcasting` (резолвиться в id `srd-2024_shield`).
- Goliath Storm's Thunder — лише якщо `race-choices` має `goliath:storm-giant` (перевірити `data/templates/srd-5.2/races.json`): `{ trigger: { event: 'reaction', on: 'damageTaken', rangeFt: 60 }, limits: { perRest: { rest: 'long', uses: { formula: 'prof' } } }, effects: [{ kind: 'dealDamage', amount: '1d8', damageType: 'thunder', target: 'eventActor' }] }`. Немає опції — пропустити й записати у STATUS «відкрито».
- Grim (`scripts/templates/grim-d100/`) і HOMM (`scripts/templates/heroes-homm/`): переглянути `docs/superpowers/research/2026-11-28-content-gaps/gap-grim.md`/`gap-homm.md` на рядки, які `damageTaken`/`hitAgainst`-реакція робить FULL; змінювати лише такі (очікування — жодних: HOMM реакції вже на `hit role:target`, Grim T:OPT потребує Momentum). Результат звірки — одним рядком у звіті задачі.
- `pnpm srd:build`, потім `pnpm template validate srd-5.2` (або валідатор, яким користувалась Ч2 — дивись `package.json`); агент може їх запускати (це не тести).

- [ ] Тести (`reaction-overrides.test.ts`, читають згенеровані `data/templates/srd-5.2/*.json`): Shield/Hellish Rebuke мають `casting.reactionOn` і зберегли `casting.trigger`; 8 юнітів мають Parry/Riposte з тригером `reaction` і правильним N; Shield Guardian `whose ally rangeFt 5`; Black Pudding більше не має здібності з назвою `Parry (Reaction)`; кожна здібність проходить `AbilitySchema` (або ability-валідатор, яким користуються інші тести `scripts/srd/__tests__`).
- [ ] Дані + `srd:build`.
- [ ] Commit `feat(content): part 3 reaction data (Shield, Hellish Rebuke, Parry, Protection)`.

### Task 8: Вердикти, покриття «після», документація

**Files:**
- Modify: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `docs/superpowers/research/2026-11-28-content-gaps/coverage-after.md`, `docs/architecture/abilities.md`, `docs/architecture/battle.md`, `docs/STATUS.md`

**Decisions:**
- `verdicts.json`: `srd-2024_shield` → FULL `[]`; `srd-2024_hellish-rebuke` → FULL `[]` (якщо live-тест кейсу 7 зелений; інакше лишити PARTIAL з поясненням); інші змінені рядки — за фактом Task 7. Юніти — авто-класифікація (вердиктів немає).
- `pnpm content:coverage --template srd-5.2|grim-d100|heroes-homm` — додати в `coverage-after.md` розділ «Coverage after Part 3» з трьома блоками (як попередні частини) + таблицею «до → після» (числа «до» — з розділу «Покриття «до»» цього плану).
- `abilities.md`: новий розділ «Реакції (Ч3 покриття здібностей)»: тригер `reaction {on, whose, attackKind, rangeFt}`, подія `type:'reaction'` (емітить лише виконавець), `isActionScopedTrigger` для hitAgainst, `casting.reactionOn` у заклинань, правило «реакція не відкриває вкладеного вікна» (`withoutReaction`, depth).
- `battle.md`: розділ «Вікно реакції»: модель паузи (`shown.kind:'reaction'`, `hidden.key/reactionChoices/critResume`), пріоритет над crit-паузою, `CritResume.critAnswered`, місця приводу (`run.ts` після `judge`, `outcome.ts` spell-атака, `applyFlowDamage` depth 0), `combat.rejudgeHit` (немає → немає `hitAgainst`), операція `counter-window` дії `reaction/pass/expire/closeAll`, редакція для гравців, вимкнення в preview/під-касті.
- `docs/STATUS.md` (українською, формат записів Ч1/Ч2): новий запис «Епік «Покриття здібностей», частина 3 — вікно реакції (`feat/ability-coverage-p3`, ../dnd-tracker-reactions, 2026-11-29, НЕ змерджено, шаблони НЕ опубліковано — чекає «так» власника)» з пунктами «Гейти» (заповнює контролер у Task 9), «Приріст FULL/PARTIAL/NONE», «Відкрито» (не зроблено за spec: `targetedBy`, `saveFailed`, `damageIncoming` — Stone's Endurance/Absorb Elements, `missedBy`, реакції на атаки поза ходом, Storm's Thunder — якщо пропущено; rider після промаху від реакції не пропонується); у записі Ч2 замінити «НЕ змерджено» на «змерджено в локальний main 879f3e631, НЕ запушено»; оновити `_Оновлено:_`.

- [ ] Вердикти + coverage + docs (агент може запускати `pnpm content:coverage` — це не тест).
- [ ] Commit `docs: ability coverage part 3 — verdicts, coverage, abilities.md, battle.md, STATUS`.

---

### Task 9: Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main` (або `pnpm exec eslint --fix` по змінених папках: `lib/utils/battle/reaction`, `lib/utils/battle/crit-choice`, `lib/utils/battle/attack`, `lib/utils/battle/spell`, `lib/utils/battle/common`, `lib/utils/abilities`, `lib/server/battles`, `lib/hooks/battle`, `components/battle/counter`, `components/spells`, `systems/d20`, `systems/wfrp`, `scripts/srd`). Ратчети `system-imports`/`system-literals`/`i18n-exempt`/`cyrillic-comments` не ростуть.
2. Падіння — виправлення через Sonnet-агента з точним списком тестів; повторно лише `pnpm test:related`.
3. Фінальне Opus-рев'ю всієї гілки (фокус епіку + Review Focus цього плану + «Відхилення від spec»); виправлення — Sonnet, без повторного рев'ю.
4. Дописати в STATUS «Гейти» (кількість тестів, результат рев'ю, що виправлено/відкрито).
5. Живий прогін у браузері (Shield гравцем проти гобліна; Parry юніта проти атаки гравця; таймаут вікна) — лише за згодою власника; якщо не робився — так і записати в STATUS.
6. Merge/push/публікація шаблонів (`pnpm constructor:srd-template`) — лише після «так» власника.
