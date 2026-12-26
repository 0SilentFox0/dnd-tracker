# Механіки кампанії на тригерах (етап 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ збирає в `/dm/rules` власну бойову механіку («коли → умова → що → ліміт»), бачить її превью й конфлікти, і вона працює в бою.

**Architecture:** механіка = `Ability` у новій секції правил ядра `customMechanics`; під час збірки учасника вона стає `ResolvedAbility` із джерелом `mechanic`, далі працює наявний рушій. Додаються три ефекти: `check`, `extraTurn`, `strikeBack`. За `ability.rolls` кидок або стає в чергу учасника й бій чекає людину, або робиться сервером одразу. Відсіч виконує фаза атаки: ефект лише передає запит через колектор у `AbilityRunContext`.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, Vitest, next-intl.

**Spec:** [2026-12-26-campaign-rules-constructor-design.md](../specs/2026-12-26-campaign-rules-constructor-design.md), розділ «Етап 1».

## Global Constraints

- Гілка `feat/rules-constructor` від `fix/audit-wave-0`, папка `../dnd-tracker-rules`; злиття аудиту в main не чекаємо. Номери рядків нижче взято з `3d996658f`: перед задачею звір файл.
- Ядро не називає систем і модулів: жодних `'morale'`/`'retaliation'` у `lib/`, `components/`.
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; логіка в `lib/utils` і `lib/hooks`.
- Тексти лише в `messages/{uk,en}/*.json`, обидві мови в тому ж коміті. Коментарі в коді мінімальні, англійською.
- Міграцій БД немає. `campaign.rules` лишається JSON.
- Кампанія без `customMechanics` поводиться точно як раніше.
- **Перемикач `ability.rolls`:** `'player'` (типово, поле можна не писати) = кидок чекає людину, сервер кидає лише за її `dice: 'auto'`; `'auto'` = сервер кидає одразу, без паузи. Керує `check` і `strikeBack`.
- Конфлікти лише попереджають, збереження не блокують.
- Під час роботи: `pnpm test:run <файл>`, `pnpm test:related <файли>`, eslint лише на змінених файлах. Повний `pnpm test:run` один раз, у задачі 8. Важкі прогони не паралелити.
- Коміти без push. `git add` лише своїх файлів.

## Дві поставки

| Поставка | Задачі |
|---|---|
| **1а.** Перевірки, додатковий хід, форма | 1, 2, 3, 5, 6, 7, у 8 лише мораль і випадкові набори, 9 |
| **1б.** Удар у відповідь | 4, потім рядки про `strikeBack` у 6 і 7, у 8 відсіч, 9 |

1а зливається окремо. У ній `strikeBack` немає ні в схемі, ні у формі. Прототип екранів: [2026-12-26-campaign-rules-constructor.html](../prototypes/2026-12-26-campaign-rules-constructor.html).

## Review Focus

1. **Одна зіпсована механіка в збереженому JSON:** решта списку лишається, а не зникає весь список (задача 5).
2. **ДМ перекинув ініціативу в раунді 1:** новий перший отримує свою перевірку рівно раз, повторного кидка немає (задача 5).
3. **Відсіч неможлива** (далекий бій без зброї, ціль упала, реакцію витрачено): ліміт не згорає (задача 4).
4. **Обидва боки мають відсіч «на всіх»:** один удар дає рівно одну відповідь (задача 4).
5. **Модуль вимкнули після створення механіки з його ефектом:** бій не падає, ефект мовчить, ДМ бачить попередження (задачі 6 і 8).
6. **Гравець вийшов посеред перевірки:** бій не зависає назавжди, ДМ кидає за нього (задача 2).
7. **Перевірка відкрита, а одну сторону знищено** (бій чекає ДМ через резерв або план): кинути можна, підкріплення й план теж доступні (задача 2).
8. **Дія сама завершує хід, а перевірка ще відкрита:** наступний учасник не починає ходити до відповіді (задача 2).

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/abilities/registry/effects/branch.ts` (новий) | запуск гілки вкладених ефектів, спільний для `when` і `check` |
| `lib/utils/abilities/registry/effects/check.ts` (новий) | ефект «перевірка» |
| `lib/utils/battle/checks/{queue,resolve}.ts` (нові) | черга перевірок і виконання гілки після кидка |
| `lib/server/battles/mutations/check-roll/` (новий) | відповідь людини на перевірку |
| `lib/utils/abilities/registry/effects/extra-turn.ts` (новий) | ефект «додатковий хід» |
| `lib/utils/abilities/registry/effects/strike-back.ts` (новий) | ефект «удар у відповідь»: лише запит |
| `lib/utils/battle/attack-phase/strike-back.ts` (новий) | виконання запитів після удару |
| `lib/utils/rules/mechanics/custom-mechanics.ts` (новий) | схема, порятунок списку |
| `lib/utils/abilities/build/mechanics.ts` (новий) | механіки → `ResolvedAbility[]` |
| `lib/utils/battle/turn/start/first-turn.ts` (новий) | `turnStart` механік для першого ходу бою |
| `lib/utils/rules/mechanics/mechanic-conflicts.ts` (новий) | перевірка конфліктів |
| `lib/utils/rules/mechanics/mechanic-preview.ts`, `preview-party.ts` (нові) | превью й частота |
| `lib/utils/rules/mechanics/mechanic-templates.ts` (новий) | шаблони «Мораль», «Відсіч» |
| `components/rules/sections/CustomMechanicsSection.tsx`, `components/rules/mechanics/*` (нові) | форма |

---

### Task 1: Ефект `check` і черга перевірок

**Files:**
- Create: `lib/utils/abilities/registry/effects/{branch,check}.ts`, `lib/utils/battle/checks/{queue,resolve}.ts`
- Modify: `lib/utils/abilities/schema/{ability,effects,nested-effects,effect-issues}.ts`, `lib/utils/abilities/registry/effects/{when,index}.ts`, `lib/utils/abilities/engine/core/types.ts`, `lib/utils/abilities/class-columns.ts:34`, `types/battle.ts` (`battleData.pendingChecks?`), `messages/{uk,en}/{abilityRegistry,abilityText,abilityEditor}.json`
- Test: `lib/utils/battle/checks/__tests__/check-effect.test.ts`

**Interfaces — Produces:**

```ts
// schema/effects.ts
export const CheckSchema; // { kind:'check', dice: DICE_RE, bonus?: Flat, atLeast: Flat,
                          //   success: NonRandomEffect[] (≤4), failure?: NonRandomEffect[] (≤4), target? }
// refine: success або failure непорожній → 'abilities.validation.checkEmpty'
// schema/ability.ts
rolls?: 'player' | 'auto';   // немає = 'player'
// registry/effects/branch.ts
export function runBranch(i: EffectApplyInput, branch: readonly NonRandomEffect[], ids: string[],
    result: EffectApplyResult, apply: (i: EffectApplyInput) => EffectApplyResult): void; // дописує в result
// battle/checks/queue.ts
export interface PendingCheck {
    id: string; ownerId: string;          // чия механіка; кидає той, у кого запис лежить
    abilityKey: string; fallback?: ResolvedAbility;  // fallback лише коли здібності вже немає в resolvedAbilities
    effectIndex: number; event: AbilityEvent; round: number; depth: number;
    dice: string; bonus: number; atLeast: number;   // числа вже пораховані
}
export const MAX_PENDING_CHECKS = 10;               // на учасника; зайве не додається, рядок у журналі
export function openChecksOf(p: BattleParticipant): readonly PendingCheck[]; // [] для того, хто не в грі
export function hasOpenChecks(ps: readonly BattleParticipant[]): boolean;
// battle/checks/resolve.ts
export function resolveCheck(ps: BattleParticipant[], rollerId: string, checkId: string,
    rolls: readonly number[], ctx: AbilityRunContext, opts: { auto: boolean }): AbilityRunResult;
// engine/core/types.ts: лише для превью, симулятора й тестів
interface AbilityRunContext { /* … */ rollCheck?: (c: PendingCheck) => readonly number[] }
```

**Рішення:**
- `rolls: 'auto'`: `applyCheck` одразу кидає `rollDiceList(dice, ctx.rng)` і виконує гілку тією ж функцією, що й `resolveCheck`; у чергу нічого не потрапляє.
- `rolls: 'player'`: `applyCheck` **не кидає**. Для кожної цілі ефекту (типово власник) додає `PendingCheck` у її `battleData.pendingChecks`. Бонус рахується від того, хто кидає, поріг від власника механіки. Черга лежить в учаснику, тож без міграції проходить через збереження, дельти й відкат.
- Із `ctx.rollCheck` перевірка виконується одразу. Серверні мутації його не передають.
- `resolveCheck` прибирає запис, рахує `сума кубиків + бонус ≥ поріг`, запускає гілку через `runBranch` зі збереженою подією; ефект гілки без `target` б'є того, хто кидав. Загиблих після гілки доводить `resolveDowned`.
- Запис зберігає ключ здібності, а не копію: менше трафіку. Для здібності з ефекту (`source.type === 'effect'`), що може зникнути, кладеться `fallback`.
- **Наслідки гілки** обробляються так само, як у `runOwnerAbilities` (`run-abilities.ts:315-335`): `downed` і `events`. Глибина береться із запису: подія з гілки запускається з `depth + 1`, тож `damageTaken → check → dealDamage` не питає по колу. Спільний код винести, не копіювати.
- `summon` усередині `check` заборонений схемою.
- Хто впав, у того черга очищується (не ховається): після підняття старі кидки не повертаються.
- `check` дозволено лише для `battleStart`, `roundStart`, `roundEnd`, `turnStart`, `turnEnd`, `attack/after`, `hit`, `miss`, `damageTaken`, `healed`, `saveResolved`, `moved`, `kill`, `effectExpired`, `spellCast/after`, `action`, `bonusAction`; інакше `abilities.validation.checkTrigger`. Для `turnEnd` і `roundEnd` дозволено лише `rolls: 'auto'` (`abilities.validation.checkAutoOnly`): хід тут уже переходить далі.
- `CheckSchema` стоїть поруч із `WhenSchema` в `BaseEffectSchema` і `EffectSchema`, у схеми заклять не додається. Вкладати `check` у `when`/`randomOf`/`check` не можна. `nestedEffects` повертає обидві гілки.

- [ ] **Step 1: Падаючі тести** (`resolved`, `makeParticipant` з `lib/utils/abilities/__tests__/fixtures.ts`)

```ts
const check = resolved({
    trigger: { event: 'turnStart' },
    effects: [{ kind: 'check', dice: '1d10', bonus: 2, atLeast: 11,
        success: [{ kind: 'heal', amount: 5 }],
        failure: [{ kind: 'dealDamage', amount: 3, damageType: 'psychic' }] }],
});
const ctx = { round: 1, rng: () => { throw new Error('silent roll'); }, rules: DEFAULT_RULES };
const queued = () => runAbilities(
    [makeParticipant({ id: 'a', hp: 10, abilities: [check] })],
    { type: 'turnStart', actorId: 'a' }, ctx).participants;

it('waits for a person instead of rolling', () => {
    const [a] = queued();
    expect(a.combatStats.currentHp).toBe(10);
    expect(openChecksOf(a)).toHaveLength(1);
});
it.each([[9, 15], [8, 7]])('a roll of %i leaves %i hp', (d10, hp) => {
    const ps = queued();
    const [a] = resolveCheck(ps, 'a', openChecksOf(ps[0])[0].id, [d10], ctx, { auto: false }).participants;
    expect(a.combatStats.currentHp).toBe(hp);
    expect(openChecksOf(a)).toHaveLength(0);
});
```

  Ще: `rolls: 'auto'` з `seq(0.85)` дає 15 HP одразу й порожню чергу; `target: 'eventTarget'` кладе запис цілі, її бонус, поріг власника; без `failure` провал лише пише рядок; той, хто впав, не блокує бій і після підняття не має старих записів; подія з гілки доходить до `damageTaken`, але другої перевірки не відкриває; 11-й запис не додається; `rollCheck` виконує одразу; заборонені тригери; схема закляття відхиляє `check`.
- [ ] **Step 2:** `pnpm test:run lib/utils/battle/checks` → FAIL.
- [ ] **Step 3:** винести тіло циклу `for (const effect of branch)` з `applyWhen` у `runBranch` без зміни логіки; написати решту.
  Рядок `abilityText.log.check`: «{ability}: {name} кидає {roll} + {bonus} = {total} проти {atLeast}, {result}», з позначкою автокидка.
- [ ] **Step 4:** тест + `pnpm test:related lib/utils/abilities/registry/effects/when.ts` → PASS.
- [ ] **Step 5:** `git commit -m "feat(abilities): a check rolls at once or waits for a person, then picks a branch"`

### Task 2: Кидок людини: сервер і вікно

**Files:**
- Create: `lib/server/battles/mutations/check-roll/check-roll-mutation.ts`, `app/api/campaigns/[id]/battles/[battleId]/check-roll/route.ts`, `lib/hooks/battle/turn/useCheckRoll.ts`, `components/battle/overlays/{CheckRollDialog,CheckWaitingBanner}.tsx`
- Modify: `lib/schemas/battle/battles.ts`, `lib/server/battles/operations/operations.ts`, `lib/utils/battle/pipeline/run-battle-mutation/guard.ts:171`, `lib/api/battle-ops.ts`, `lib/hooks/battle/turn/useTurnTimer.ts:64`, `lib/utils/battle/view/{redact-participants,player-fields,log-secrets}.ts`, `lib/utils/battle/turn/{advance-turn,run-advance-turn-loop}.ts`, `lib/server/battles/mutations/attack/attack-mutation.ts:336`, `lib/server/battles/store/prepare-save.ts:97`, `participant-patch.ts` (`PATCHABLE_PARTICIPANT_FIELDS`, `CLEARABLE`), екран бою поруч із `CounterWindowDialog`, `lib/constants/api-errors*.ts`, `messages/{uk,en}/battle.json`
- Test: `lib/server/battles/mutations/check-roll/__tests__/check-roll-mutation.test.ts`, `components/battle/overlays/__tests__/check-roll-dialog.test.tsx`

**Interfaces — Produces:**

```ts
export const checkRollSchema; // { rolls: { participantId, checkId, dice: number[] | 'auto' }[] } (1..120); задача 4 додає { strike }
export function checkRollMutation(ctx: BattleMutationContext, body: CheckRollInput): MutationResult | Promise<MutationResult>;
export function useCheckRoll(): {
    mine: { roller: BattleParticipant; check: PendingCheck }[];   // що може кинути глядач
    waitingFor: string[];                                         // імена решти
    pending: boolean;
    actions: { submit(checkId: string, dice: number[]): void; auto(checkId: string): void; autoAll(): void };
};
```

**Рішення:**
- **Право кидати:** контролер учасника або ДМ. Чужий кидок → 403.
- `dice`: кількість і межі звіряються з `diceSlots(check.dice)`, інакше 400. `'auto'` кидає сервер через `rollDiceList(dice, ctx.rng)`, бо людина це попросила.
- Уже закритий `checkId` → 422 `CHECK_STALE`, стан не міняється. Не 409: клієнт вважає кожен 409 конфліктом версій і мовчить.
- Двоє відповідають одночасно: операція має `retryOnConflict` (`battle-ops.ts`), другий кидок не губиться.
- **Пауза:** поки `hasOpenChecks`, охоронець відхиляє дії з 422 `CHECK_PENDING`. Пропускає `check-roll`, `plan-resolve`, `add-participant`, `rollback`, `reset`, `complete`, `reassign-controller` та інструменти ДМ для здоров'я і видалення учасника. Прапорець операції `allowWhileCheckPending` поруч із `allowWhileCritPending`. `check-roll` має ще й `allowWhileAwaitingDm`: інакше бій із резервом зависне назавжди. Таймер ходу стоїть, а після останньої відповіді сервер зсуває `turnStartedAt` на час очікування.
- **Хід сервера теж чекає.** Перевірка запитів цього не дає, тому потрібне поле `battleData.turnResume?: 'advance' | 'forced'` на поточному учаснику:
  - дія з `endTurn` за відкритих перевірок не викликає `advanceTurn`, а ставить `'advance'`;
  - цикл ходів зупиняється на учаснику з відкритою перевіркою до `playForcedTurn`, як при `started.pending` (`run-advance-turn-loop.ts:287`), і за потреби ставить `'forced'`;
  - коли черга спорожніла, `check-roll` прибирає поле й продовжує: спершу `forcedSkipsTurn` → `advanceTurn`, інакше `'forced'` → примусовий хід і далі цикл, `'advance'` → `advanceTurn`.
- **Вікно:** назва механіки, хто кидає, «потрібно N або більше», `DiceGrid` для одного кубика до d20, `DamageDice` для решти, кнопка `AiRollButton`. ДМ за кількох істот має «Автокидок для всіх моїх». Закрити вікно без кидка не можна, лише згорнути. Решта бачить банер «Чекаємо на кидок: …».
- **Приватність:** гравцям для істот ДМ видно лише назву й ім'я, без бонусу, порога та вмісту гілок. Те саме в журналі: `abilityText.log.check` додається в `CORE_SECRETS`, гравець бачить лише успіх чи провал.

- [ ] **Step 1: Падаючі тести**
  - сервер: свій кидок; `'auto'`; чужий 403; d10 = 11 → 400; подвійний клік: другий 422; два гравці одночасно: обидва кидки враховано; два записи одним запитом; ДМ за гравця; провал із `forcedAction: halt` у поточного передає хід; атака під час паузи 422; атака з `endTurn`, що відкрила перевірку: хід переходить лише після відповіді; учасник під примусовим ходом спершу кидає; знищена сторона з резервом: кидок і підкріплення доступні; `rollback` дозволений; дельта й журнал гравця не містять порога істоти; зміна черги шле лише поле `pendingChecks`;
  - вікно: клік по числу шле його; «Автокидок» шле `'auto'`; без кліку **жодного** запиту; «для всіх моїх» шле лише свої; гравець без прав бачить банер.
- [ ] **Step 2:** запустити → FAIL.
- [ ] **Step 3:** реалізувати.
- [ ] **Step 4:** тести + `pnpm test:run lib/__tests__/route-guards.test.ts` + `pnpm test:related lib/utils/battle/pipeline/run-battle-mutation/guard.ts` → PASS.
- [ ] **Step 5:** `git commit -m "feat(battle): a person answers a queued check by hand or with the auto-roll button"`

### Task 3: Ефект `extraTurn`

**Files:**
- Create: `lib/utils/abilities/registry/effects/extra-turn.ts`
- Modify: `lib/utils/abilities/schema/effects/effects.ts`, `lib/utils/abilities/registry/effects/index.ts`, `messages/{uk,en}/{abilityRegistry,abilityText}.json`
- Test: `lib/utils/battle/turn/__tests__/extra-turn-effect.test.ts`

**Interfaces — Produces:**

```ts
export const ABILITY_ONLY_EFFECTS = [ExtraTurnSchema /* + StrikeBackSchema у задачі 4 */] as const;
// { kind: 'extraTurn', target? }
export function applyExtraTurn(i: EffectApplyInput<Of<'extraTurn'>>): EffectApplyResult;
```

**Рішення:** `ABILITY_ONLY_EFFECTS` входить у `NonRandomEffectSchema`, `BaseEffectSchema`, `EffectSchema`, але не в `BASE_EFFECTS`: так на верхньому рівні закляття ефекту немає. Вкладений у `when` закляття відсікає перевірка в `lib/utils/spells/model/schema.ts` через `nestedEffects`. Ефект ставить `actionFlags.hasExtraTurn = true`, крім випадків `battleData.extraTurnActive`, `battleData.airborne` або вже виставленого прапорця: тоді нічого й без рядка журналу. Не більше одного за раунд: `takeExtraTurn` пише `battleData.extraTurnRound = round`, ефект у тому ж раунді не діє. Без цього двоє з `damageTaken → extraTurn` не дали б раунду закінчитися. `takeExtraTurn` не запускає `turnStart`, тож ланцюжка немає.

- [ ] **Step 1: Падаючі тести** через `advanceTurn` на двох учасниках:
  - A отримав ефект на `turnStart` → після ходу B індекс повертається до A, раунд той самий, `extraTurnActive === true`;
  - після додаткового ходу починається раунд 2, прапорець знято;
  - ефект під час `extraTurnActive` прапорця не ставить;
  - двоє взаємно дають собі додаткові ходи: у раунді по одному на кожного;
  - закляття з `extraTurn` на верхньому рівні й усередині `when` не проходить схему.
- [ ] **Step 2:** запустити → FAIL.
- [ ] **Step 3:** реалізувати через `each` (`registry/effects/each.ts`).
- [ ] **Step 4:** тест + `pnpm test:related lib/utils/battle/turn/advance-turn.ts` → PASS.
- [ ] **Step 5:** `git commit -m "feat(abilities): an extra turn effect"`

### Task 4: Ефект `strikeBack`

**Files:**
- Create: `lib/utils/abilities/registry/effects/strike-back.ts`, `lib/utils/battle/attack-phase/strike-back.ts`
- Modify: `lib/utils/abilities/schema/{effects,effect-issues,nested-effects}.ts`, `lib/utils/abilities/engine/core/{types,run-abilities,usage}.ts`, `lib/utils/battle/types/attack-process.ts`, `lib/utils/battle/attack/process/run.ts:55-67` (створення `flow.ctx`), `lib/utils/battle/attack-phase/strike.ts:180-192`, `lib/utils/battle/attack/{counter-strike,server-attack}.ts`, `lib/utils/battle/checks/queue.ts`, `check-roll-mutation.ts`, `useCheckRoll.ts`, `CheckRollDialog.tsx`, повідомлення
- Test: `lib/utils/battle/attack-phase/__tests__/strike-back.test.ts`

**Interfaces — Produces:**

```ts
// schema: { kind: 'strikeBack', usesReaction: boolean }   (без target: б'є того, хто атакував)
export const hasStrikeBack: (effects: readonly { kind: string }[]) => boolean; // разом із вкладеними в check/when
// engine/core/types.ts
export interface StrikeBackRequest { ownerId: string; ability: Pick<ResolvedAbility, 'key' | 'name' | 'limits' | 'rolls'>; usesReaction: boolean }
interface AbilityRunContext { /* … */ onStrikeBack?: (r: StrikeBackRequest) => void }
interface ProcessAttackParams { /* … */ onStrikeBack?: (r: StrikeBackRequest) => void }
// engine/core/usage.ts
export function refundUse(p: BattleParticipant, key: string, pool?: { key: string; cost: number }): BattleParticipant;
// attack-phase/strike-back.ts
export function answerStrikeBacks(input: {
    participants: BattleParticipant[]; attackerId: string; defenderId: string; attackKind: AttackType;
    criticalEffect?: CriticalEffect; round: number; rules: Ruleset; map?: BattleMapConfig | null;
    requests: readonly StrikeBackRequest[];
    blocked: boolean;                                    // модуль уже відповів або критичний промах
    strike: AfterAttackCtx['counterStrike'];
}): AfterAttackResult;
// attack/counter-strike.ts: перевірки з counterStrike окремо, без кидка
export function counterWeapon(input: Omit<CounterStrikeInput, 'rng' | 'battleId'>): { attack: BattleAttack; bonusPercent: number } | null;
// attack/server-attack.ts: ServerAttackInput і CounterStrikeInput отримують
entered?: Pick<ResolveAttackCtx, 'manualRoll' | 'roll' | 'system'> & { damageRolls?: number[] };
// checks/queue.ts: та сама черга, та сама пауза
export interface PendingStrike { id: string; kind: 'strike'; ability: StrikeBackRequest['ability'];
    targetId: string; attackKind: AttackType; usesReaction: boolean; round: number }
```

**Рішення:**
- Колектор передає лише `strikeAt`. Де його немає (удар у відповідь, провокована, легендарна, відкладена атака, закляття), `runOwnerAbilities` пропускає здібність із `hasStrikeBack` **до** `recordUse`. Це і є захист від ланцюжків.
- Виконання йде після `runAfterAttack`. `blocked = after?.handled || attackRoll.isCriticalFail`.
- На один удар одна відповідь: перший запит, що вдався; решта отримує `refundUse`.
- Повернення ліміту лише тоді, коли `strikeBack` єдиний ефект здібності. Інакше `[heal, strikeBack]` давав би безкінечне лікування від далеких атак.
- Реакція витрачається через один спільний помічник; додати його в перелік `economy.spend` специфікації ORC 2e, коли той епік дійде до коду.
- Перед ударом із `usesReaction`: якщо `hasUsedReaction`, то відмова й повернення; інакше прапорець ставиться **до** `counterStrike`, а при `null` усе повертається.
- **`rolls: 'player'`:** якщо `counterWeapon` не `null`, `answerStrikeBacks` не б'є, а кладе `PendingStrike` власнику (ліміт і реакцію вже витрачено). Вікно відкривається після завершення всієї атаки. Якщо до того хтось із двох упав, запис прибирається, ліміт і реакція повертаються.
- Відповідь на `PendingStrike` іде тим самим `check-roll`: `dice: 'auto'` або `{ strike: entered }`. Сервер передає `entered` у `counterStrike`. У d20-базах удар поза ходом кубики зараз **ігнорує**: `resolveOffTurn` (`systems/d20/rules/attack/resolve.ts:27`) завжди кидає два d20 з `rng`. Його треба навчити брати `manualRoll` і введений другий кубик; вікно просить другий кубик, коли є перевага чи перешкода. `damageRolls` замінює `rollGroups` і звіряється з `damageDiceSlots` (на криті 5e удвічі). Колектора тут немає, тож ланцюжка теж.
- Вікно бере наявні кроки кидка й шкоди майстра атаки (`components/battle/wizards/attack/`). У базах, де влучання судить сервер (`serverJudged`), показується їхній `RollBody`. Якщо крок не відділяється від майстра без його переписування, для такої бази лишити тільки «Автокидок» і записати це власнику.
- `refundUse` зменшує `battle/round/turn` на 1 (не нижче 0) і прибирає `lastRound`.
- Усередині `check` колектор передає `checkRollMutation`: після гілки викликає `counterStrike` з `attackKind` збереженої події (`CounterStrikeInput.attack` звузити до `Pick<BattleAttack, 'type'>`, більше з нього нічого не читається).
- Валідація в `triggeredEffectIssues`: дозволено лише `attack` (`phase: 'after'`), `hit`, `miss` з `role: 'target'` і без `whose: 'ally'` → `abilities.validation.strikeBackTrigger`.

- [ ] **Step 1: Падаючі тести**

| Випадок | Очікування |
|---|---|
| ближня атака по власнику | одна додаткова дія в журналі, HP нападника змінилось |
| `perRound: 1`, два удари | одна відповідь |
| `usesReaction`, реакцію витрачено | відповіді немає, `abilityUsage[key].round === 0` |
| далека атака, у власника лише ближня зброя | відповіді немає, ліміт цілий |
| власник упав від удару | відповіді немає, ліміт цілий |
| механіка в обох | рівно одна відповідь; ліміт нападника не зачеплено |
| хук модуля повернув `handled` | відповіді немає, ліміт цілий |
| критичний промах | відповіді немає, ліміт цілий |
| `strikeBack` усередині `check` | відповідь лише після успішного кидка людини |
| `rolls: 'player'` | HP нападника не змінилось, один `PendingStrike`, `rng`, що кидає виняток, не викликано |
| введено влучання 15 і шкоду `[4]` у `d20`, `dnd5e`, `homm`, `wfrp` | у журналі саме ці числа |
| введено два d20 при перешкоді | береться менший |
| `[heal, strikeBack]`, далека атака | лікування раз за ліміт, повернення немає |
| введено промах | шкоди немає, ліміт витрачено |
| серія з двох ударів, власник упав від другого | запису немає, ліміт цілий |
| шкода поза межами кубика | 400, запис лишається |
| тригер `turnStart` | помилка схеми |

- [ ] **Step 2:** запустити → FAIL.
- [ ] **Step 3:** реалізувати за рішеннями вище.
- [ ] **Step 4:** тест + `pnpm test:related lib/utils/battle/attack-phase/strike.ts lib/utils/abilities/engine/core/run/run-abilities.ts` → PASS.
- [ ] **Step 5:** `git commit -m "feat(battle): a strike-back effect answers one strike and never chains"`

### Task 5: Секція правил і збірка учасника

**Files:**
- Create: `lib/utils/rules/mechanics/custom-mechanics.ts`, `lib/utils/abilities/build/mechanics.ts`, `lib/utils/battle/turn/start/first-turn.ts`
- Modify: `lib/utils/rules/{section-shapes,core-sections,defaults}.ts`, `types/abilities.ts:16` (`'mechanic'` у `CoreAbilitySourceType`), `lib/server/battles/participant/from-character/resources.ts:129`, `lib/utils/battle/participant/sources/from-unit.ts:161`, `lib/server/battles/mutations/start/start-battle-handler.ts`, `lib/utils/battle/turn/start/enter-turn.ts:59`, `lib/server/campaigns/rules/rules.ts`
- Test: `lib/utils/rules/mechanics/__tests__/custom-mechanics.test.ts`, `lib/utils/abilities/build/__tests__/mechanics.test.ts`, `lib/utils/battle/turn/start/__tests__/first-turn.test.ts`

**Interfaces — Produces:**

```ts
export const CustomMechanicSchema;                 // поля зі специфікації; id: /^[a-z0-9-]{1,40}$/
export type CustomMechanic = z.output<typeof CustomMechanicSchema>;
export const MAX_MECHANICS = 30;
export function salvageMechanics(raw: unknown): CustomMechanic[] | undefined; // не масив → undefined
export function mechanicAbilities(
    rules: Pick<Ruleset, 'customMechanics'>, who: 'heroes' | 'units'): ResolvedAbility[];
export function fireFirstTurnMechanics(order: BattleParticipant[], ctx: AbilityRunContext):
    { participants: BattleParticipant[]; messages: LogLine[] };
```

**Рішення:**
- Секція `customMechanics: { list }`, `owner: 'core'`, `group: 'combat'`, `mechanic: true`, типово `[]`. Унікальність `id`: `refine` секції.
- `parseItem` при помилці бере `default`, тобто губить увесь список. Тому елемент `list` отримує `upgrade: salvageMechanics`, що лишає правильні записи й прибирає повтори `id`. `refine` секції при повторі теж скидає все до типового (`sections.ts:238`), тому повтори прибираються ще до нього, у схемі елемента (`transform`), а `refine` лишається тільки на вході `mergeRules`.
- Заборонені в механіці: тригер `rest`; `limits.pool`, `limits.perRest`, `limits.legendaryCost`, прапорці `abilityLimitFlags`; `perform`; `{ scale }`; приховані кидки `limits.chance`, `save`, `randomOf`, `repeatSave`, `saveEnds` → `rules.validation.mechanicField`.
- `source = { type: 'mechanic', id: m.id, name: m.name }`, `ability.name = m.name`. Вимкнені пропускаються. Механіки додаються в кінець списку, **до** `bakePassives`, щоб пасивні теж діяли.
- `updateCampaignRules` викликає `assertEffectsInComposition(system, нові, наявні)`: чужий новий ефект → 422, уже збережений лишається. `flatten` у `traits-guard.ts:41` бачить лише `options`: замінити на `nestedEffects`, інакше ефект усередині `check` або `when` пройде.
- Підказка складності будує юнітів із тими самими `rules` (`balance/unit-library.ts`): передавати туди правила без `customMechanics`, щоб напис «не враховує» був правдою. Перевірити тестом.
- `fireFirstTurnMechanics` бере першого, хто ходить (`takesTurn`), і через `runAbilityList` запускає лише його здібності `source.type === 'mechanic'` з `turnStart`, якщо `battleData.mechanicsTurnRound !== round`. Те саме поле пише й перевіряє `processTurnStart` для механік: після перестановки ініціативи колишній перший не кидає вдруге в тому ж раунді. Коли `rolls: 'auto'` і перший учасник упав або пропускає хід, викликається `advanceTurn`. Викликається після сортування ініціативи (рядки йдуть у запис `triggers-start`) і в `enterChangedTurn` замість ранього `return unchanged` для раунду 1.

- [ ] **Step 1: Падаючі тести**
  - розбір: правил без секції → `[]`; `[добра, зіпсована, добра]` → дві добрі; 31 запис і дубль `id` відхиляються в `RulesetPatchSchema`/`mergeRules`;
  - збірка: `appliesTo` × герой/юніт (6 випадків); вимкнена не потрапляє; пасивна `modifyStat maxHp +5` збільшує `maxHp` і героя, і юніта; ключ `mechanic:<id>:<ability.id>`;
  - перший хід: перший кидає в раунді 1; уміння з джерелом `skill` і `turnStart` **не** спрацьовує; після зміни порядку новий перший отримує одну перевірку, повторна зміна назад другої не додає, і власний хід колишнього першого теж; після старту бій чекає кидка; з `auto` і `halt` перший пропускає хід одразу;
  - сервер: ефект вимкненого модуля в новій механіці → 422, також усередині `check` і `when`.
- [ ] **Step 2:** запустити три файли → FAIL.
- [ ] **Step 3:** реалізувати. Золоті знімки правил (`lib/utils/rules/__tests__/__golden__`, `default-rules-fixture`) отримують лише нову порожню секцію: переглянути diff перед оновленням.
- [ ] **Step 4:** тести + `pnpm test:related lib/utils/rules/section-shapes.ts` + `pnpm cycles` → PASS, нових циклів немає.
- [ ] **Step 5:** порівняти розмір JSON-схеми операції `rules.update` для ШІ та MCP до і після. Якщо виросла більш ніж удвічі, вилучити `customMechanics` зі схеми цього інструмента до етапу 6 і записати це в `docs/architecture/ai.md`.
- [ ] **Step 6:** `git commit -m "feat(rules): campaign mechanics reach every participant as abilities"`

### Task 6: Конфлікти, шаблони, превью

**Files:**
- Create: `lib/utils/rules/{mechanic-conflicts,mechanic-templates,mechanic-preview,preview-party}.ts`
- Modify: `lib/utils/rules/systems/meta.ts` (`provides?`), `systems/{morale,retaliation}/meta.ts`, `messages/{uk,en}/rules.json`
- Test: `lib/utils/rules/__tests__/mechanic-{conflicts,preview}.test.ts`

**Interfaces — Produces:**

```ts
// meta.ts
type MechanicTag = 'strikeBack' | 'extraTurn';
interface SystemMeta { /* … */ provides?: readonly MechanicTag[] }  // morale: extraTurn; retaliation: strikeBack
// mechanic-conflicts.ts
export interface MechanicConflict {
    code: 'strikeBackTwice' | 'extraTurnTwice' | 'strikeBackUnlimited' | 'effectOff';
    mechanicIds: string[];
    module?: string;       // id модуля для підпису gameTerms.module.<id>.name
}
export function mechanicConflicts(rules: Ruleset): MechanicConflict[];
// mechanic-templates.ts
export const MECHANIC_TEMPLATES: readonly { id: 'morale' | 'strikeBack' | 'blank'; build(name: string): CustomMechanic }[];
// mechanic-preview.ts
export interface MechanicPreview {
    fired: boolean; lines: LogLine[];
    outcome: { extraTurn: boolean; skipsTurn: boolean; strikesBack: boolean };
}
export function previewMechanic(m: CustomMechanic, rules: Ruleset, seed: number): MechanicPreview;
export function previewOdds(m: CustomMechanic, rules: Ruleset, runs?: number): // типово 200
    { fired: number; extraTurn: number; skipsTurn: number; strikesBack: number }; // частки 0..1
```

**Рішення:**
- `strikeBackTwice`/`extraTurnTwice`: дві ввімкнені механіки з перетином `appliesTo` або механіка + активний модуль із відповідним `provides`. Id шаблонів — це id заготовок ядра, а не модулів; якщо сторож `system-literals` заперечить, назвати `courageCheck` і `counterBlow`.
- `strikeBackUnlimited`: немає `usesReaction`, `perRound`, `perTurn`, `perBattle`, `cooldownRounds`.
- `effectOff`: `isEffectInComposition` каже «ні» для ефекту або вкладеного.
- Шаблон моралі: `turnStart` → `check 1d20 + wis_mod ≥ 15` → `extraTurn`; провал порожній. Назви змінних звірити з `FORMULA_VARIABLES` активної системи; де `wis_mod` немає, бонус = 0. Шаблон відсічі: `attack/after`, `target` → `strikeBack { usesReaction: true }`, `rolls: 'auto'`; у моралі `rolls: 'player'`.
- Превью: герой і ворог поруч із `preview-party.ts` (без імпорту з `__tests__`), подія за типом тригера, `mulberry32(seed)`; `rules` = чернетка форми. Для `passive` показує лише опис. `Math.random` не використовується. Кидки обох режимів виконуються одразу із зерном (`ctx.rollCheck`, відсіч як `auto`): це розрахунок поза боєм.

- [ ] **Step 1: Падаючі тести:** кожен код конфлікту має позитивний і негативний випадок (вимкнена механіка й `heroes` + `units` конфлікту не дають); однакове зерно дає однаковий результат; `check 1d10 ≥ 6` дає частку 0,5 ± 0,1; кожен `Trigger['event']`, дозволений механіці, має подію-зразок без винятку; обидва шаблони проходять `CustomMechanicSchema`.
- [ ] **Step 2:** запустити → FAIL.
- [ ] **Step 3:** реалізувати.
- [ ] **Step 4:** тести + `pnpm test:run lib/__tests__/system-contract.test.ts lib/__tests__/system-literals.test.ts` → PASS.
- [ ] **Step 5:** `git commit -m "feat(rules): mechanic conflicts, templates and an engine-run preview"`

### Task 7: Форма в `/dm/rules`

**Files:**
- Create: `components/rules/sections/CustomMechanicsSection.tsx`, `components/rules/mechanics/{MechanicList,MechanicEditor,MechanicPreviewPanel,ConflictNotes}.tsx`, `components/abilities/flow/CheckEditor.tsx`, `lib/hooks/campaigns/useCustomMechanics.ts`
- Modify: `components/rules/editors.ts`, `components/abilities/flow/EffectCard.tsx`, `components/rules/builder/group-icons.ts`, `messages/{uk,en}/{rules,rulesBuilder,abilities}.json`
- Test: `components/rules/__tests__/custom-mechanics-section.test.tsx`, `components/abilities/__tests__/check-editor.test.tsx`

**Interfaces — Produces:**

```ts
export function useCustomMechanics(form: RulesFormState): {
    list: CustomMechanic[]; selected: CustomMechanic | null; conflicts: MechanicConflict[];
    actions: { select(id: string): void; add(templateId: string): void; update(m: CustomMechanic): void;
               remove(id: string): void; toggle(id: string): void };
};
```

**Рішення:**
- Розкладка: список із перемикачами → редактор (назва, «Кого стосується», `AbilityListEditor` з `display={{ single: true }}`) → превью збоку, на вузькому екрані знизу.
- Перемикач «Хто кидає»: «Гравець» / «Одразу авто» з підказкою «За істот кидає ДМ». Видно лише тоді, коли в механіці є `check` або `strikeBack`. Той самий перемикач у редакторі вмінь за тієї ж умови.
- «Додати» відкриває вибір: Мораль, Відсіч, Порожня.
- Превью перераховується на зміну чернетки із затримкою 300 мс, вантажиться через `next/dynamic`; кнопка «Кинути ще» міняє зерно.
- Під превью постійний рядок: «Підказка складності бою цю механіку ще не враховує».
- Конфлікти показано біля механіки і в списку; «Зберегти» активна. Неправильна схема «Зберегти» блокує, як у формах умінь.
- `CheckEditor` повторює будову `WhenEditor` (дві гілки `NestedEffectsEditor`, до 4 ефектів). `check` додати в `NESTING_KINDS` і у фільтри вкладених видів поруч із `when`/`randomOf`. У редакторі заклять нових видів немає.
- Без нових фонів; золото лише там, де воно має значення.

- [ ] **Step 1: Падаючі тести** (`// @vitest-environment happy-dom`): додати «Відсіч» → запис у чернетці; вимкнути → `enabled: false`; «Хто кидає» змінює `ability.rolls` і зникає без `check` та `strikeBack`; конфлікт видно, «Зберегти» активна; порожня назва блокує; видалення обирає сусідню; у `CheckEditor` додати ефект в «Успіх» і «Провал»; у вкладеному виборі немає `check`.
- [ ] **Step 2:** запустити → FAIL.
- [ ] **Step 3:** реалізувати.
- [ ] **Step 4:** тести + `pnpm test:ratchets` (i18n, розмір файлів і функцій, бюджети маршрутів) → PASS.
- [ ] **Step 5:** `git commit -m "feat(rules): the campaign mechanics builder with a live preview"`

### Task 8: Доказ на моралі й відсічі

**Files:**
- Create: `systems/morale/__tests__/rules/mechanic-parity.test.ts`, `systems/retaliation/__tests__/rules/mechanic-parity.test.ts`, `lib/__tests__/custom-mechanics-battle.test.ts`

**Це точка перевірки епіку.** Якщо паритет вимагає коду під конкретну механіку, зупинитись і винести власнику.

- [ ] **Step 1: Мораль.** Для значень −3…3 і кожного d10 від 1 до 10 результат механіки дорівнює `checkMorale`. Дві механіки, `morale` — змінна формул модуля:
  - значення > 0: `check 1d10 + morale ≥ 11` → `extraTurn`;
  - значення < 0: `check 1d10 + morale ≥ 1`, провал → `forcedAction: halt`.

  При 0 жодна не змінює хід. Кидок подається через `resolveCheck`, як від людини. Порівнюються додатковий хід і пропуск; різниця в журналі, події `moraleCheck` і бонусі `moraleChance` свідома. Паніка модуля ще й витрачає реакцію (`apply-pending.ts:92`), `halt` ні: це теж свідома різниця, тест її називає.
- [ ] **Step 2: Відсіч.** Той самий удар із тим самим `rng`: (а) модуль увімкнено, механіки немає; (б) модуль вимкнено, шаблон «Відсіч» (`rolls: 'auto'`). Однакові HP обох, кількість відповідей і `hasUsedReaction` для: першого удару, другого в серії, далекої атаки, `noRetaliation` у нападника, критичного промаху. Свідома різниця: модуль відповідає лише на перший удар серії, тож після критичного промаху першим ударом механіка відповість на другий, а модуль ні.
- [ ] **Step 3: Випадкові набори.** 100 зерен: 0–4 механіки з дозволених тригерів та ефектів × `d20`, `dnd5e`, `homm`, `wfrp`. Бій 2×2 проходить 5 раундів `advanceTurn` з ударами без винятків, обидва значення `rolls`, відкриті кидки закриває тест; окремо `rng`, що кидає виняток, доводить: з `rolls: 'player'` перевірка сама не кидає; за раунд учасник має не більше одного додаткового ходу. Окремо: механіка з ефектом вимкненого модуля нічого не робить і не падає.
- [ ] **Step 4:** повний `pnpm test:run` один раз, потім `pnpm lint:dirs --changed main`, `pnpm exec tsc --noEmit` послідовно → PASS.
- [ ] **Step 5:** `git commit -m "test(rules): built mechanics match the morale and retaliation modules"`

### Task 9: Документи й жива перевірка

**Files:**
- Modify: `docs/architecture/{abilities,rule-systems,battle}.md`, `docs/STATUS.md`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, довідка для екрана правил

- [ ] **Step 1:** описати секцію, три ефекти, `provides`, правило колектора `onStrikeBack`, перший хід; додати запис «що нового» і довідку.
- [ ] **Step 2:** `/simplify` на diff гілки (1–2 агенти), потім одне фінальне рев'ю Opus.
- [ ] **Step 3: Браузер** (`next start`, нова власна кампанія, не копія справжньої; Pusher спільний із продом):
  1. створити «Відсіч» і «Мораль» із шаблонів, змінити поріг: превью й частота змінилися;
  2. увімкнути модуль відсічі: видно попередження, збереження працює;
  3. новий бій: перед першим ходом відкривається вікно моралі; один раз ввести число, один раз «Автокидок»; без натискання нічого не відбувається; рядок журналу має кидок, поріг і назву;
  4. ворог б'є героя: одна відповідь без вікна, другий удар без неї; перемкнути «Відсіч» на «Гравець», новий бій: відкривається вікно, ввести влучання й шкоду;
     перемкнути «Мораль» на «Одразу авто»: вікна немає, рядок у журналі є;
  5. змінити правила під час бою: розпочатий бій грає за старими, новий за новими;
  6. другий акаунт (гравець): кидає за свого героя, за істот бачить банер без порога; закрити вкладку гравця посеред перевірки: ДМ кидає за нього;
  7. видалити кампанію.
- [ ] **Step 4:** перевірка на розгорнутому прев'ю гілки. Пуш гілки запускає платну збірку, тому спершу спитати власника. Без цього етап позначається «перевірено локально», не «готово».
- [ ] **Step 5:** `git commit -m "docs(rules): campaign mechanics"`

## Частина 1б: доповнення (26.12, чекає «так» власника)

Додає до задачі 4 каталог готових механік, розділи «Модулі» й «Механіки» та заміну модуля відсічі. Де доповнення суперечить задачам 4, 6, 7, діє доповнення.

### Чим механіка мала відрізнятися від модуля

Звірено з `systems/retaliation/rules/{after-attack,state}.ts`.

| Модуль сьогодні | Що було б за задачею 4 | Рішення |
|---|---|---|
| відповідає лише на **перший** удар серії | на будь-який удар, доки є ліміт | `strikeBack` слухає лише `ctx.first`; якщо перший удар критично схибив, серія лишається без відповіді, як зараз |
| одна реакція між власними ходами, лічильник скидає початок ходу | `perRound` скидає початок раунду | `usesReaction` має власний лічильник ядра `battleData.strikeBacks`, скидання на початку ходу власника; лімітів у шаблоні немає |
| `extraRetaliations` додає відповіді на ту саму реакцію; реакція зникає після останньої | одна відповідь | ядро рахує `1 + сума extraRetaliations`, `hasUsedReaction` ставиться на останній |
| `unlimitedRetaliation` не чіпає реакції | не враховано | ядро: без лічильника й без реакції |
| `noRetaliation` в нападника | працює через `counterBlockFlags()` | без змін |
| чекає, доки відповість атака нагоди (`handled`) | так само | `blocked` |
| діє й на істот, призваних без запису юніта | механік вони не отримують | **питання 1** |
| шкода, журнал, ефекти: дія типу `retaliation` | та сама `counterActionType()` | тип дії переходить у ядро зі збереженим id: старі журнали читаються |

Прапорці `extraRetaliations` і `unlimitedRetaliation` діють лише на `strikeBack` з `usesReaction: true`. Без реакції рахують звичайні ліміти механіки.

### Task 10: Каталог готових механік

**Files:** Create `lib/utils/rules/mechanics/ready/{catalog,seed}.ts`; Modify `custom-mechanics.ts`, `mechanic-templates.ts`, `lib/utils/rules/{schema,core-sections}.ts`, `systems/homm/meta.ts`, `lib/utils/rules/systems/meta.ts`, `messages/{uk,en}/rules.json`

```ts
type ReadyMechanicId = 'counterBlow';                    // далі: opportunityStrike (1в), courage (4)
interface CustomMechanic { /* … */ ready?: ReadyMechanicId }   // позначка походження
interface CustomMechanicsSection { list: CustomMechanic[]; seeded?: ReadyMechanicId[] }
interface SystemMeta { preset?: { /* … */ mechanics?: readonly ReadyMechanicId[] } }  // homm: ['counterBlow']
export const READY_MECHANICS: Record<ReadyMechanicId, { build(rules: Ruleset): CustomMechanic }>;
export function seedReadyMechanics(stored: unknown, rules: Ruleset): Ruleset;   // чиста, повторний виклик нічого не міняє
export function isModified(m: CustomMechanic, rules: Ruleset): boolean;          // керує «Повернути стандартну»
```

- `counterBlow`: `attack/after`, роль `target` → `strikeBack { usesReaction: true }`, `rolls: 'auto'`, `appliesTo: 'all'`.
- Засів іде **під час читання правил**: якщо пресет чи список модулів вмикає готову механіку, а її id немає в `seeded`, додається копія. `enabled` = старий `actions.retaliation !== false`. Наступне збереження записує результат. Один шлях для кампаній, шаблонів, експорту й резервних копій; скрипта по бойовій базі не треба.
- Видалена ДМ механіка не повертається: її id лишається в `seeded`. Повернути можна з групи «Готові».
- Назва й опис готової механіки порожні в даних, доки ДМ їх не змінив; екран і журнал беруть переклад `rules.readyMechanics.<id>`. Оновлення каталогу не міняє кампаній: копія зберігає `ability` повністю.
- Ліміт 30 рахує лише власні механіки.

**Тести:** `homm` без секції → механіка ввімкнена; `actions.retaliation: false` → є, але вимкнена; `dnd5e` і `wfrp` → немає; повторне читання й збереження не дублює; видалена не повертається; зміна імені вимикає переклад; старий експорт і версія шаблону проходять.

### Task 11: Прапорці й тип дії в ядро

**Files:** `lib/utils/abilities/schema/flags/`, `lib/utils/abilities/registry/effects/flags/`, `lib/utils/battle/action-types.ts`, `messages/{uk,en}/battleLog.json`, `systems/retaliation/{meta,rules}`

- Схеми й рядки трьох прапорців переїжджають у ядро, **збережені назви не міняються**: умінь, предметів і шаблонів не чіпаємо.
- `actionTypes` ядра отримує запис `retaliation` (той самий id), підписи з ядра; ключі `retaliationLog.*` лишаються в `legacyKeys`.
- Модуль до видалення читає ці ж прапорці й тип, тому порівняння в задачі 13 чесне.

### Task 12: Розпочаті бої

Правила бою закріплені на старті, а здібності учасника вже зібрані. Читач знімка учасника (поруч із наявним читанням старого стану) для бою, де модуль був активний, а `seeded` немає:
- додає в `resolvedAbilities` механіку `counterBlow`, якщо її ще нема;
- переносить `ext.retaliation.used` у `battleData.strikeBacks`.

**Тести:** знімок `homm5-participants.json` дає ту саму відповідь, що й раніше; реакцію, витрачену до оновлення, вдруге не дає; повторне читання нічого не додає; відкат ходу назад через момент оновлення працює.

### Task 13: Доказ (ворота)

`systems/retaliation/__tests__/rules/mechanic-parity.test.ts`: однакові бої, раз із модулем, раз із `counterBlow` і вимкненим модулем. Порівнюємо HP, реакції, рядки журналу, порядок викликів `rng`.

- Таблиця: серія з 1–3 ударів; крит, критичний промах; далека атака; `counterAttack` із далекою; `noRetaliation`; `extraRetaliations` 1 і 2; `unlimitedRetaliation`; витрачена реакція; атака нагоди перед відсіччю; падіння власника чи нападника; `NO_REACTION`; відкладена й легендарна атака; шипи; призвана істота.
- 200 випадкових боїв по 5 раундів у `homm` і `dnd5e` з увімкненим модулем, фіксовані зерна, нуль відмінностей.
- Наявні `retaliation-{count,reaction,flags}.test.ts` проходять в обох режимах без зміни очікувань.
- Відмінність = зупинка: або виправити ядро загальним правилом, або показати власнику. Окремих гілок «для відсічі» в ядрі немає.

### Task 14: Екран правил: «Модулі» й «Механіки»

**Files:** `components/rules/system/`, `components/rules/sections/CustomMechanicsSection.tsx`, `components/rules/mechanics/MechanicList.tsx`, `lib/utils/rules/builder/groups.ts`, `systems/retaliation/ui`, `messages/{uk,en}/{rules,rulesBuilder}.json`

- Дві окремі картки на `/dm/rules`: **«Модулі»** (наявні перемикачі модулів, тексти зі специфікації) і **«Механіки»**. Механіки виходять із підгрупи групи «Бій».
- «Механіки»: група «Готові» (усі з каталогу, доступні цій базі, з перемикачем; невикористана показана вимкненою) і «Ваші» з кнопкою «Створити механіку».
- У готовій: «Змінити», «Скопіювати у ваші», «Повернути стандартну» (лише коли змінено, з підтвердженням). Видалення лише у ваших.
- Перемикач «Відсіч» зникає з «Дій», а пошук за словом «відсіч» веде до механіки.
- Рядки `strikeBack` із задач 6 і 7 входять сюди: `strikeBackTwice`, `strikeBackUnlimited`, «Хто кидає», превью.

**Тести:** групи й кнопки; вимкнути готову → у чернетці `enabled: false`; змінити й повернути; скопіювати дає новий id без `ready`; активний модуль і механіка разом → попередження; 390 px без горизонтального прокручування.

### Task 15: Видалення модуля — **після воріт, за окремим «так»**

- `homm` і пресети: `retaliation` прибрати з `modules`, id додати до списку видалених модулів у `catalog.ts` (його читачі вже пропускають такі id).
- Видалити `systems/retaliation`, `pnpm systems:index`, ratchets перегенерувати; порівняльний тест лишається із записаними очікуваннями модуля.
- Шаблони `heroes-homm` перевидати окремо: це запис у бойову базу.

### Порядок

| Черга | Паралельно | Модель |
|---|---|---|
| 1 | 11 (прапорці й тип дії) | Sonnet |
| 2 | 4 (ефект, з правками таблиці вище) · 10 (каталог) | Sonnet · Sonnet |
| 3 | 12 (розпочаті бої) · 14 (екран) | Sonnet · Sonnet |
| 4 | 13 (доказ), рев'ю Opus на хвилю, повний прогін, жива перевірка ДМ і гравцем | Sonnet, Opus |
| **ворота** | показати власнику таблицю відмінностей | — |
| 5 | 15 | Sonnet |

До воріт засіву немає: `seedReadyMechanics` готова й перевірена, але читання правил її не викликає, а `homm` ще не має `preset.mechanics`. У `homm` діє модуль; готову відсіч ДМ може ввімкнути сам і побачить попередження про подвійну. Задача 15 одним комітом вмикає засів, читання розпочатих боїв (задача 12) і прибирає модуль. Засівати раніше вимкненою не можна: збережене `enabled: false` лишило б кампанію без відсічі після видалення модуля.

### Питання власнику

1. **Призвані істоти без запису юніта.** Сьогодні вони мають відсіч від модуля, а механік за рішенням етапу 1 не отримують. Рекомендую дати їм усі механіки з `appliesTo` «усі» чи «істоти»: інакше відсіч зміниться, а для ДМ призвана істота нічим не відрізняється від решти.
2. **Видалення модуля після воріт** окремим кроком (задача 15). Рекомендую так: доки модуль у коді, доказ можна повторити.

## Порядок і ролі

1а йде чотирма паралельними смугами: [дорожня карта](2026-12-26-rules-constructor-roadmap.md), розділ «Етап 1а». Якщо виконавець один: 1 → 2 → 3 → 5 → 6 → 7 → 8 → 9. 1б: 4 → 6 → 7 → 8 → 9 (лише частини про відсіч). Задачі 1 і 3 можна дати одному виконавцю. Виконавці Sonnet, фінальне рев'ю Opus, без рев'ю після кожної задачі.
Нова сесія після кожної хвилі.
