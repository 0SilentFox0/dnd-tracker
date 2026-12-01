# Покриття здібностей Ч2 — нові події-тригери. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Агенти тести НЕ запускають** (рішення власника): пишуть тести, `pnpm exec tsc` не обов'язковий; один повний `pnpm test:run` + tsc + eslint наприкінці частини робить контролер. Рев'ю після кожної задачі немає — одне фінальне Opus-рев'ю.

**Goal:** нові події `miss`, `damageTaken`, `healed`, `saveResolved`, `moved`, `hit` для spell-атак; ефекти `repeatSave`, `endEffect`; ціль `grantSource`; `grantAbility` у `chooseOne`; `halfOnMiss`; дані SRD/Grim/HOMM.

**Architecture:** події — розширення `TriggerSchema`/`AbilityEvent`/`TRIGGER_REGISTRY`, стріляються через `fire(flow, …)` у наявних місцях пайплайнів; петлі блокує правило «нові події шкоди/лікування/руху лише при `ctx.depth === 0`, тригерні прогони — з `depth + 1`». Ефекти — `BASE_EFFECTS` + `BASE_EFFECT_REGISTRY`.

**Tech Stack:** TypeScript strict, Zod, Vitest, next-intl.

**Spec:** `docs/archive/superpowers/2026-11-29-ability-coverage-p2-events.md` — прочитати перед задачею.

## Global Constraints

- Ядро не називає системи/модулі; без нових записів у `ratchets/system-literals-exempt.json`/`system-imports-exempt.json`.
- Ефекти читаються лише через `collectModifiers`/`runAbilities`; колонка `abilities` — лише через `lib/utils/abilities/read.ts`.
- Кожен новий тригер/ефект: Zod-схема + реєстр + редактор (field metas) + i18n `messages/{uk,en}/abilityRegistry.json` (і `editors.json`/`spellEditor.json` за потреби) + опис у summary.
- Нові поля JSONB лише опційні; старі рядки валідні й поводяться як раніше.
- Стан бою змінюється лише в пайплайні `runBattleMutation`; `snapshot` разом із `snapshotHash`.
- Коментарі англійською, мінімальні; кирилиця в коді заборонена (ESLint).
- Імпорти лише `@/…`; цикли перевіряє `pnpm cycles`.
- Тести в сусідніх `__tests__/`; фікстури — `lib/utils/abilities/__tests__/fixtures.ts` (`makeParticipant`).

## Review Focus

1. Старий `hit`-тригер без `source` не стріляє від spell-атаки (HOMM/SRD здібності не змінюють поведінку) — тест у Task 2.
2. Петля Warding Bond між двома кастерами (A зв'язав B, B зв'язав A) — одна шкода дає рівно одну віддзеркалену, не нескінченність — тест у Task 3.
3. `endEffect`/`repeatSave` з `'grant'` не знімає ефекти іншого кастера того ж заклинання — тест у Task 5.
4. dry-run (preview) не стріляє нових подій із побічними ефектами двічі — подія стріляється в мутації, а preview викликає ту саму мутацію: тест у Task 3 на «рівно один раз» через `runAbilities`-шпигуна.
5. WFRP-кампанія: `repeatSave` без `rollEffectEnds` у системі — no-op без падіння — тест у Task 5.

---

### Task 1: Тригери — схема, події, матчери, редактор, i18n, summary

**Files:**
- Modify: `lib/utils/abilities/schema/triggers.ts`, `types/abilities.ts` (`AbilityEvent`, ~59-120), `lib/utils/abilities/registry/triggers.ts`, `lib/utils/abilities/engine/core/events.ts`, `messages/{uk,en}/abilityRegistry.json`, summary/describe (де описуються тригери — знайти за `summary.triggers.`)
- Test: `lib/utils/abilities/registry/__tests__/trigger-p2-events.test.ts`

**Interfaces (Produces):**
```ts
// TriggerSchema additions
{ event: 'hit', role, whose?, attackKind?, source?: 'weapon'|'spell'|'any' } // absent = 'weapon'
{ event: 'miss', role: 'attacker'|'target', attackKind?, source?: 'weapon'|'spell'|'any' } // absent = 'any'
{ event: 'damageTaken', role: 'target'|'source', damageKinds?: string[] /*min 1*/, minAmount?: number /*int ≥1*/ }
{ event: 'healed', role: 'target'|'healer' }
{ event: 'saveResolved', result: 'success'|'fail'|'any', role: 'saver'|'caster', ability?: AbilityKey }
{ event: 'moved', cause: 'voluntary'|'forced'|'any' }
// AbilityEvent additions
| { type: 'hit'; …existing; spellId?: string }
| { type: 'miss'; actorId: string; targetId: string; attackKind: AttackKindOfEvent; spellId?: string }
| { type: 'damageTaken'; actorId: string | null; targetId: string; amount: number; damageType?: string }
| { type: 'healed'; actorId: string | null; targetId: string; amount: number }
| { type: 'saveResolved'; actorId: string | null; targetId: string; ability: AbilityKey; success: boolean }
| { type: 'moved'; actorId: string | null; targetId: string; forced: boolean }
```
- `damageKinds` — тип як у `damageType` наявних схем (подивитися `schema/damage-kind.ts`, перевикористати enum, якщо є).
- Матчери: `role:'target'|'saver'` ⇒ `e.targetId === id(o)`; `role:'attacker'|'source'|'healer'|'caster'` ⇒ `e.actorId === id(o)`. `hit/miss.source`: `'weapon'` ⇔ `!e.spellId`, `'spell'` ⇔ `!!e.spellId`. `damageTaken`: `amount >= (minAmount ?? 1)`, `damageKinds` ⇒ `e.damageType` у списку. `moved.cause`: voluntary ⇔ `!forced`.
- `events.ts`: `eventTargetIds` додає `miss/damageTaken/healed/saveResolved/moved` → `[e.targetId]`; `eventAttackKind` — `miss` як `hit`; `eventDamage` — `damageTaken`/`healed` → `e.amount`.
- Групи: `miss` — outgoing, `damageTaken`/`healed`/`saveResolved` — incoming, `moved` — myTurn. `isActionScopedTrigger` (`schema/kinds.ts`) — переглянути, чи нові події action-scoped (ні).

- [ ] Тести (`triggerMatches`): кожна подія — матч для правильної ролі, немає для іншого учасника; `hit` без `source` + `spellId` ⇒ false, `source:'spell'` ⇒ true; `miss` без `source` матчить обидва; `damageTaken minAmount 5` vs amount 4/5; `damageKinds ['fire']` vs `cold`; `moved cause forced` vs `forced:false`; `saveResolved result fail` vs `success:true`; `TriggerSchema` відкидає `damageKinds: []`.
- [ ] Реалізація + i18n ключі (назви подій, полів, опцій) в обох мовах + describe-сегменти.
- [ ] Commit `feat(abilities): miss, damageTaken, healed, saveResolved, moved triggers`.

### Task 2: Атаки — `miss` (зброя + заклинання), `hit` для spell-атак, `halfOnMiss`

**Files:**
- Modify: `lib/utils/battle/attack/process/miss.ts` (~94), `lib/utils/battle/attack/process/critical-fail.ts` (~62), `lib/utils/battle/spell/cast/outcome.ts` (`resolveSpellAttack`, гілка `!hit` ~294, псевдо-атака `spellAttackType` ~104), `lib/utils/battle/spell/cast/effects.ts` (застосування `dealDamage` ~315), `lib/utils/spells/model/schema.ts` (resolution attack), spell editor (поле `halfOnMiss`), `messages/{uk,en}/spellEditor.json`
- Test: `lib/utils/battle/attack/__tests__/miss-event.test.ts`, `lib/utils/battle/spell/__tests__/spell-hit-miss-events.test.ts`

**Decisions:**
- Зброя: `fire(flow, { type:'miss', actorId, targetId, attackKind: attackKindOf(attack.type) })` на початку `handleMiss` і `handleCriticalFail` — до наявного `attack after`. Рівно один раз на атаку.
- Spell-атака, промах: `fire(flow, { type:'miss', …, attackKind: <як у псевдо-атаці>, spellId: spell.id })` у гілці `!hit` для кожної цілі.
- Spell-атака, влучання: `fire(flow, { type:'hit', actorId: casterId, targetId, attackKind, spellId, damage: <фактична шкода цілі після опору, сума dealDamage цього касту>, crit, damageType })` один раз на ціль після застосування шкоди. Якщо в заклинання немає `dealDamage` — `damage: 0`. Лише для resolution attack (не save/auto).
- `halfOnMiss?: true` у attack-resolution схемі заклинання (точне місце — де лежить `resolution.kind === 'attack'`). При промаху: базові `dealDamage` ефекти (не `dot`, не райдери/`hitRider`, не `onHit`-умовні) застосовуються з `Math.floor(rolled / 2)`; без поля — поточна поведінка (SKIPPED). Редактор: чекбокс у блоці attack-resolution.

- [ ] Тести: miss від зброї (звичайний промах і nat 1 з `criticalEffect`) — подія рівно один раз; spell-атака з `rng`, що дає промах ⇒ `miss` зі `spellId`; влучання ⇒ `hit` зі `spellId` і `damage` = зменшення HP; здібність `{event:'hit', role:'attacker'}` без `source` у кастера НЕ стріляє від spell-влучання (Review Focus 1), з `source:'spell'` — стріляє; `halfOnMiss`: 4d4 з фіксованим rng ⇒ половина шкоди, без поля — 0; схема приймає старий рядок без поля.
- [ ] Реалізація.
- [ ] Commit `feat(battle): miss event, hit for spell attacks, halfOnMiss`.

### Task 3: `damageTaken` і `healed` + правило глибини

**Files:**
- Create: `lib/utils/battle/common/emit-events.ts`
- Modify: `lib/utils/battle/common/action-flow.ts` (`applyFlowDamage` ~62), `lib/utils/abilities/registry/effects/hp.ts` (`applyDealDamage` ~128, `applyHeal` ~158), `lib/utils/battle/turn/turn-start.ts` (DoT ~202), `lib/utils/battle/grid/hazard.ts` (~195), `lib/utils/battle/spell/cast/effects.ts` (spell heal ~143), `lib/utils/battle/attack/process/hit-effects.ts` (~31), `lib/utils/battle/turn/effects.ts` (HoT ~73-92)
- Test: `lib/utils/battle/common/__tests__/emit-events.test.ts`, `lib/utils/abilities/__tests__/damage-taken-depth.test.ts`

**Interfaces (Produces):**
```ts
// emit-events.ts
export function damageTakenEvent(a: { actorId: string | null; targetId: string; amount: number; damageType?: string }): AbilityEvent | null; // null when amount <= 0
export function healedEvent(a: { actorId: string | null; targetId: string; amount: number }): AbilityEvent | null;
// Runs abilities for the event only at depth 0; nested run gets depth + 1.
export function emitAtDepth0(
    ps: BattleParticipant[], event: AbilityEvent | null, ctx: AbilityRunContext
): AbilityRunResult | null;
```
- `amount` — фактичне зменшення HP+tempHp (для heal — фактичне збільшення HP, з урахуванням максимуму); 0 ⇒ події немає.
- У flow-контексті (`applyFlowDamage`, spell heal, hit-effects): `if ((flow.ctx.depth ?? 0) === 0) fire(flow, ev)` — `fire` має передати `depth + 1` у прогін (додати опційний параметр або обгортку `fireNested(flow, ev)` в `action-flow.ts`, не міняючи поведінку наявних викликів).
- В executors (`applyDealDamage`, `applyHeal`): `emitAtDepth0(result.participants, ev, input.ctx)` і злиття `participants/messages/summons` у результат executor-а.
- Turn-start DoT, HoT, hazard: ті самі хелпери з ctx, що є в місці виклику (depth там 0); `actorId` — `effect.source?.participantId ?? null` (DoT/HoT), власник зони/hazard або `null`.
- `pending-hits.ts`, `resisted-ability-damage.ts`, `cast-test.ts`, `round-start.ts` — подію не стріляють у цій частині (записати в STATUS «відкрито»), якщо інтеграція не тривіальна через уже наявний `applyFlowDamage`.

- [ ] Тести: `damageTakenEvent` з amount 0 ⇒ null; атака зброєю ⇒ здібність цілі `{damageTaken role target}` стріляє рівно раз; `role source` — у атакувальника; здібність `damageTaken → dealDamage eventActor 3` (thorns-подібна) — атакувальник отримує 3, і його власна `damageTaken`-здібність НЕ стріляє (depth 1); Review Focus 2: A і B з взаємним `damageTaken role target → dealDamage grantSource/eventActor amount eventDamage` — одна атака дає рівно одну відповідь; heal повному HP ⇒ `healed` не стріляє; heal з 5/10 на +8 ⇒ amount 5; HoT на початку ходу ⇒ `healed`.
- [ ] Реалізація.
- [ ] Commit `feat(battle): damageTaken and healed events with depth guard`.

### Task 4: `saveResolved` і `moved`

**Files:**
- Modify: `lib/utils/battle/spell/cast/outcome.ts` (`resolveOutcome` ~433-465), `lib/utils/abilities/engine/core/initial-save.ts` (~46), `lib/utils/battle/spell/zone-fire.ts` (~126), `lib/utils/battle/saves/types.ts` (~96), `systems/d20/rules/saves/index.ts` (`rollSaveEnds` ~21), `lib/utils/battle/turn/end-turn-cleanup.ts` (~34), `lib/server/battles/mutations/move/move-mutation.ts` (`finishMove` ~268), `lib/utils/abilities/registry/effects/push.ts` (~61-80)
- Test: `lib/utils/battle/saves/__tests__/save-resolved-event.test.ts`, `lib/server/battles/mutations/move/__tests__/moved-event.test.ts`, `lib/utils/abilities/__tests__/push-moved-event.test.ts`

**Decisions:**
- `saveResolved { actorId: caster/source | null, targetId: saver, ability, success }`; spell save: `success` = результат не `fail` (`half` — success). Один раз на ціль.
- `rollEnds` у `saves`-контракті: результат отримує опційне `results?: Array<{ effectId: string; ability: AbilityKey; success: boolean; sourceId?: string }>`; d20 заповнює, `none`/інші — не міняються. `finishTurnEffects` стріляє `saveResolved` для кожного запису (через `runAbilities` з ctx, що там є; якщо ctx немає — передати з `advance-turn.ts`).
- `moved`: у `finishMove` після оновлення позиції, якщо позиція змінилась: `{ actorId: moverId, targetId: moverId, forced: false }`; результат прогону зливається в `MutationResult` (participants + events як у `withGrantExpiry`: `systemEvent(round, lineText(messages))`). Шляхи `MODE_MOVES`/`returnToStart`, що обходять `finishMove`, — не стріляють (відкрито в STATUS).
- `applyPush`: після зміни позиції, якщо `steps > 0`: `emitAtDepth0(ps, { type:'moved', actorId: ownerId, targetId, forced: true }, ctx)` (хелпер з Task 3).

- [ ] Тести: spell save fail/success ⇒ подія з правильним `success`; initial save ability ⇒ подія; d20 `rollEnds` повертає `results`; end-of-turn save ⇒ `saveResolved` у носія; walk move ⇒ `moved forced:false` рівно раз; move на ту саму клітинку ⇒ немає; push 10 ft ⇒ `moved forced:true` з `actorId` штовхача; push, заблокований стіною (0 кроків) ⇒ немає.
- [ ] Реалізація.
- [ ] Commit `feat(battle): saveResolved and moved events`.

### Task 5: Ефекти `repeatSave`, `endEffect`, ціль `grantSource`

**Files:**
- Modify: `lib/utils/abilities/schema/effects.ts` (`BASE_EFFECTS` ~531), `lib/utils/abilities/schema/kinds.ts` (`ABILITY_TARGETS` ~21: + `'grantSource'`), `lib/utils/abilities/engine/core/targets.ts`, `lib/utils/abilities/engine/core/participants.ts` (`grantedAbilitiesOf` ~101), `types/abilities.ts` (`ResolvedAbility` + `grantedBy?`), `lib/utils/abilities/registry/effects/index.ts` (~107), `lib/utils/battle/saves/types.ts`, `systems/d20/rules/saves/index.ts`, i18n, summary
- Create: `lib/utils/abilities/registry/effects/effect-match.ts`, `lib/utils/abilities/registry/effects/end-effects.ts`
- Test: `lib/utils/abilities/__tests__/end-effect.test.ts`, `lib/utils/abilities/__tests__/repeat-save.test.ts`, `lib/utils/abilities/__tests__/grant-source-target.test.ts`

**Interfaces (Produces):**
```ts
// schema
export const EffectMatchSchema = z.union([
    z.literal('grant'),
    z.object({ condition: z.string().min(1).optional(), markId: z.string().min(1).optional() })
        .refine((m) => !!m.condition || !!m.markId),
]);
RepeatSaveSchema = { kind: 'repeatSave', target: AbilityTargetSchema, match: EffectMatchSchema }
EndEffectSchema  = { kind: 'endEffect',  target: AbilityTargetSchema, match: EffectMatchSchema }
// types
ResolvedAbility.grantedBy?: { casterId: string; effectId: string } // set in grantedAbilitiesOf, not persisted in `granted`
// effect-match.ts
export function matchingEffects(holder: BattleParticipant, match: EffectMatch, ability: ResolvedAbility): ActiveEffect[];
// 'grant': carrier = holder effect with id ability.grantedBy.effectId (if absent on this holder or ability has no grantedBy → []);
//          result = holder effects with source.participantId === grantedBy.casterId && source.abilityName === carrier.source?.abilityName
// object: effects whose condition key === match.condition (look up how conditions are stored on ActiveEffect) OR mark id === match.markId
// saves contract (optional member)
rollEffectEnds?(p: BattleParticipant, effectId: string, participants: BattleParticipant[], rules: Ruleset, rng: Rng):
    { participant: BattleParticipant; messages: LogLine[]; success: boolean | null } // null = effect has no saveEnds
```
- `grantSource` target ⇒ `[ability.grantedBy.casterId]`, якщо учасник існує й активний; інакше `[]`. Передати `ability` у резолвер цілей, якщо його там немає.
- `endEffect` apply: для кожної цілі `removeEffects(p, (e) => ids.has(e.id))`; лог `battleLog.abilityFx.effectEnded`. Знятий носій `granted` — без `effectExpired` (кінець за власною дією, не за часом) — зафіксувати в abilities.md.
- `repeatSave` apply: для кожного збігу з `saveEnds` — `savesOf(rules).rollEffectEnds?.(…)`; немає методу ⇒ no-op; результат стріляє `saveResolved` (через `emitAtDepth0` з Task 3, `actorId` = `e.saveEnds`-джерело `e.source?.participantId ?? null`).
- d20 `rollEffectEnds` витягнути з `rollSaveEnds` (спільне ядро для одного ефекту; `rollSaveEnds` викликає його в циклі й будує `results` з Task 4 — якщо Task 4 вже змінила `rollSaveEnds`, перевикористати).
- `isEffectInSystem`/фільтр редактора: обидва ефекти — загальні (усі системи), `repeatSave` у WFRP — no-op.
- Редактор: поля `target`, `match` (select «надання/стан/мітка» + текст); describe-сегменти; i18n обома мовами.

- [ ] Тести: `endEffect 'grant'` знімає носій і стан того ж кастера/заклинання, але НЕ той самий стан від іншого кастера (Review Focus 3); `endEffect` поза наданою здібністю з `'grant'` ⇒ нічого; `{markId}` знімає мітку; `repeatSave` успіх ⇒ стан знято, провал ⇒ лишився, ефект без `saveEnds` ⇒ пропуск; WFRP rules без `rollEffectEnds` ⇒ no-op без помилки (Review Focus 5); `grantSource` ⇒ кастер, мертвий кастер ⇒ `[]`; Sanctuary-сценарій: надана здібність `{attack before attacker → endEffect 'grant'}` — після атаки носія `disadvantageForAttackers` від Sanctuary більше немає й атака не мала disadvantage від нього (порядок: `attack before` стріляє до розрахунку кидка — перевірити `run.ts:121`; якщо модифікатори зібрано раніше — перенести збір після `attack before`).
- [ ] Реалізація.
- [ ] Commit `feat(abilities): repeatSave, endEffect effects and grantSource target`.

### Task 6: `grantAbility` у `chooseOne`

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (`ChooseOneSchema` ~198-201), виконання `chooseOne` у `lib/utils/battle/spell/cast/` (знайти за `chooseOne`), `lib/utils/battle/spell/cast/grant-ability.ts`, редактор опцій chooseOne (`lib/utils/spells/editor/spell-only.ts` + компонент опцій), `describe-spell-only.ts`
- Test: `lib/utils/spells/model/__tests__/choose-one-grant.test.ts`, `lib/utils/battle/spell/__tests__/choose-one-grant.test.ts`

**Decisions:**
- `options: z.array(z.union([NonRandomEffectSchema, GrantAbilitySchema])).min(2).max(7)` — без `z.lazy`. Якщо `GrantAbilitySchema` має `superRefine` і не вміщується в `discriminatedUnion` — `z.union`.
- Обрана опція `grantAbility` ⇒ `applyGrantAbilities({ …, effects: [option] })` з тим самим індексом-ключем, що дає стабільний `timedKey` (індекс опції всередині chooseOne, щоб два варіанти не злипались і повторний каст замінював, а не дублював).
- Редактор: у списку видів опції є `grantAbility` (рендер наявного `GrantAbilityEditor`).

- [ ] Тести: схема приймає chooseOne з двома `grantAbility`, відкидає одну опцію; каст із вибором опції 2 ⇒ ціль має носія з abilities опції 2; повторний каст із опцією 1 — без дубля носіїв від того самого заклинання (ту саму здібність заміщено або обидві — зафіксувати поведінку тестом відповідно до `upsertTimedEffect`).
- [ ] Реалізація.
- [ ] Commit `feat(spells): grantAbility options in chooseOne`.

### Task 7: Дані + вердикти + метрика

**Files:**
- Modify: `scripts/srd/overrides/spells.ts` / `spells-riders.ts` (там, де зараз ці заклинання), `scripts/srd/overrides/monster-actions.ts` (Dominate Mind, Aboleth), `scripts/templates/grim-d100/…`, `scripts/templates/heroes-homm/…` (лише рядки, що стають FULL), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `coverage-after.md`

**Decisions (дані — як у spec, розділ «Дані»):**
- Dominate Beast/Person/Monster, Dominate Mind (Aboleth), Hideous Laughter: + `grantAbility` цілі на тривалість стану: `{ trigger: {event:'damageTaken', role:'target'}, effects: [{kind:'repeatSave', target:'self', match:'grant'}] }`.
- Sanctuary: `grantAbility` цілі `{attack before attacker}` і `{spellCast before caster}` (два надання або одне з двома здібностями — як дозволяє схема) → `endEffect {target:'self', match:'grant'}`; Wis-сейв атакувальника лишається нотою.
- Invisibility, Mislead: те саме + `{damageTaken role source}`.
- Warding Bond: `grantAbility` цілі `{damageTaken role target → dealDamage target:'grantSource' amount {of:'eventDamage'}}` (подивитися точний синтаксис amount у `engine/core/amount.ts`), +1 AC/resistance — якщо вже є, лишити.
- Acid Arrow: `halfOnMiss: true`.
- Fire Shield: `chooseOne` з двома `grantAbility` (warm: resistance cold + `hit role target attackKind melee → dealDamage eventActor 2d8 fire`; chill — дзеркально).
- Hex/Hunter's Mark: перевірити, що `damageBonus perMark` працює для spell-атак кастера (Ч1 блокер — нотатка; вердикт оновити, якщо FULL).
- Grim/HOMM: переглянути `gap-grim.md`/`gap-homm.md` на ключі, які закривають нові події; міняти лише рядки, що стають FULL; інакше — нічого.
- `verdicts.json` — оновити вердикти змінених рядків; `pnpm content:coverage --template srd-5.2|grim-d100|heroes-homm` до (на main) / після, таблиця в `coverage-after.md`.

- [ ] Дані + вердикти (агент може запускати `pnpm content:coverage` і валідатори пакетів — це не тести).
- [ ] Commit `feat(content): part 2 event data for SRD/Grim/HOMM, coverage after part 2`.

---

## Кінець частини (контролер)

1. `pnpm test:run` (один повний), `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`.
2. Фінальне Opus-рев'ю всієї гілки (фокус епіку + Review Focus вище); виправлення — Sonnet.
3. `docs/architecture/abilities.md` (нові події, правило глибини, `EffectMatch`, `grantSource`), `battle.md` (місця подій), `docs/STATUS.md` (приріст, відкрите).
4. Merge/push/публікація шаблонів — лише після «так» власника.
