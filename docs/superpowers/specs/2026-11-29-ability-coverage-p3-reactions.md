# Покриття здібностей, Ч3 — узагальнене вікно реакції (spec)

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (розділ «Частина 3»). База — main з Ч1 і Ч2 (879f3e631).

## Мета

Реакція поза ходом, яку власник **обирає** в момент приводу і яка може змінити дію, що її спровокувала: Shield і Parry перетворюють влучання на промах, Hellish Rebuke б'є того, хто завдав шкоди. Дані: SRD Shield, Hellish Rebuke, Parry ×8 монстрів, Protection (Shield Guardian), Whirlwind of Sand (частково), Protective Magic (Lich); Grim/HOMM — лише рядки, що стають FULL.

## Перевикористовуємо

- **Модель паузи «запит + seed → повтор»** (counter window і crit choice): мутація повертає `scene.pendingChoice = {shown, hidden:{request, seed, serverRolls, userId, isDM}}`, відповідь повторює вихідну мутацію з тим самим seed (`mulberry32`) + картою відповідей. Нічого не призупиняється посеред функції.
- **`runWithCritChoice` + `createCritGate`** (`battle/crit-choice/`): `CritPicker` уже має `rider`/`negate` з детермінованими ключами; додаємо третій підпикер `react`. Атака (`attack-mutation.ts`) і закляття (`spell-mutation.ts`) вже під ним.
- **Інфраструктура counter window** (`battle/counter/`, `mutations/counter-window/`): `deadline` + `COUNTER_WINDOW_MS`, `useCounterNudge` + `expire` з `EXPIRE_SKEW_MS`, офери по реакторах, `dm`-офери, `redactPendingForPlayers`, перевірка прав відповіді, guard `allowWhileCritPending`, `reassign-controller`.
- **Відбір реакторів** як у `counterReactors` (`counter/eligibility.ts`): `isActive`, `reactionsOf(rules).blocker`, видимість, дальність `footprintDistance * cellFeetOf`, наявність заклинання (`knownSpells` + `slotLevelsFor` або живий грант `usableGrant`).
- **Інлайн-каст реакції в чужій дії** — як `runAutoReactions` (`spell/auto-reaction.ts`): `cast(params)` з `flow.ps`, `flow.ctx.rng`, витрата реакції через `spendCastEconomy` (`cost:'reaction'`).
- Виконання здібності — `runAbilityList` з подією-приводом (`hit`/`damageTaken` з Ч2), ліміти — `withinLimits`/`recordUse`, `actionModifiers` як у `attack phase:'before'` (event-scoped `modifyStat armor`).
- `getEffectiveArmorClass` (`participant/helpers.ts`) для повторного судження влучання.

Нового поза переліченим: підпикер `react`, `shown.kind:'reaction'`, системний хук `combat.rejudgeHit`, тригер `reaction`, поле заклинання `reactionOn`, діалог вікна реакції.

## Рішення

### Приводи (MVP)

| `on` | Момент | Ціль реакції | Хто реагує |
|---|---|---|---|
| `hitAgainst` | атака (зброя або spell-атака) влучила, **до** шкоди; не крит | атакований (`whose:'self'`) або союзник атакованого (`whose:'ally'`, `rangeFt`) | Shield, Parry, Protection (Shield Guardian), Whirlwind of Sand |
| `damageTaken` | шкоду застосовано (місце `damageTaken`-події Ч2, `depth 0`, `actorId` є) | той, хто завдав шкоди (`eventActor`) | Hellish Rebuke, Storm's Thunder |

Не робимо в Ч3: `targetedBy`, `saveFailed` (перекид — Ч6), `damageIncoming` (Stone's Endurance, Absorb Elements — зменшення шкоди до застосування), `missedBy` (Riposte-атака), реакції на атаки поза ходом (OA, readied — `resolveOffTurn` без пикера), `enemyLeavesReach` (OA не чіпаємо).

### Декларація

- **Тригер здібності** `{ event: 'reaction', on: 'hitAgainst'|'damageTaken', whose?: 'self'|'ally' (default self), attackKind?: melee|ranged, rangeFt? }`. `runAbilities` його ніколи не стріляє сам (`matches` → false); його читає лише гейт реакцій. Реєстр, редактор, summary, i18n — як інші тригери.
- **Заклинання** `reactionOn?: { on, whose?, attackKind? }` у `SpellDefinitionSchema` (має сенс лише з `cost:'reaction'`; валідатор попереджає інакше). Без поля — як зараз (ручний каст реакцією). Ціль: `hitAgainst` + `targeting self` → сам реактор; `whose:'ally'` → атакований союзник; `damageTaken` → `eventActor`. Дальність — `targeting.range` від реактора до цілі.
- Counterspell лишається на `interruptCast` і своєму `kind:'counter'` — без змін поведінки.

### Пауза й повтор

1. Під час виконання атаки/закляття в точці приводу ядро питає `ctx.crit?.react?.(info)`, `info = { on, key, attackerId, targetId, total?, defense?, damage? }`. Ключ детермінований: `react:${on}:${targetId}:${n}` (n — порядковий номер приводу цього типу для цілі в дії).
2. Гейт збирає офери (реактори + їхні варіанти: заклинання зі слотами / грант / здібність). Немає оферів → нічого. Є офери, ключ без відповіді → запис, дію відкинуто, `pendingChoice = { shown: { kind:'reaction', windowId, deadline, trigger: { on, attackerId, targetId, total?, defense?, damage? }, offers }, hidden: { action:'attack'|'spell', request, seed, serverRolls?, userId, isDM, reactionChoices, critResume? } }`. Пауза — на **першому** приводі з оферами; наступні приводи цієї ж дії відкриють нове вікно при повторі.
3. Відповіді (`react {optionId, slotLevel?}` / `pass`) накопичуються в офері; коли всі відповіли або `expire` — повтор вихідної мутації з `resume = { seed, reactionChoices }` (+ попередні відповіді crit). Пріоритет: якщо на одному проході є і crit-тригери, і офери реакції — спершу вікно реакції.
4. На повторі пикер за ключем з відповіддю **виконує** реакції інлайн у порядку ініціативи реакторів: заклинання — інлайн-каст (як `runAutoReactions`, rng — `flow.ctx.rng`), здібність — `runAbilityList` з подією-приводом; витрата реакції, слота/гранту/ліміту. Потім:
   - `hitAgainst`: повторне судження `combat.rejudgeHit?({ result, target: оновлений, extraDefense })` — d20: `crit || (!fumble && total >= getEffectiveArmorClass(target) + extraDefense)`, де `extraDefense` — `actionModifiers` armor від здібності (Parry діє лише на цю атаку), а Shield — таймовий ефект, уже в `flow.ps`. Spell-атака в `outcome.ts` — те саме в ядрі. Промах → гілка промаху (подія `miss` Ч2, `halfOnMiss`). Система без `rejudgeHit` → офери `hitAgainst` не будуються (WFRP має Fate).
   - `damageTaken`: реакція після шкоди, нічого не переграє.
5. Таймаут/від'єднання: дедлайн і `expire` як у counter (решта оферів → `pass`), бій не блокується. DM може `closeAll`.

### Операція й клієнт

- Операція `counter-window` (route, `lib/api`, `useCounterWindowOp`) обслуговує обидва `kind`; у схемі нова дія `reaction { windowId, reactorId, optionId, slotLevel? }`; `pass`/`expire`/`closeAll` спільні. Повтор через `deps.attack`/`deps.spell` (як у crit-choice).
- Типи: `ShownReaction`, `HiddenReaction`, `ReactionOffer { reactorId, dm, options: [{ id, kind:'spell'|'ability', spellId?|abilityId?, slotLevels?, label }], answer? }`, гард `asShownReaction`. `redactPendingForPlayers` ховає `dm`-офери (і їхні варіанти) від гравців.
- UI: `ReactionWindowDialog` (опис приводу «Гоблін влучив: 17 проти КЗ 15» / «Гоблін завдав 8 шкоди», варіанти, вибір слота, «Без реакції», таймер) поряд із `CounterWindowDialog`; хук `useReactionWindow` поряд із `useCounterWindow`, nudge спільний.

## Дані (джерела шаблонів)

- SRD: Shield (`reactionOn hitAgainst`; ефекти без змін), Hellish Rebuke (`reactionOn damageTaken`); Parry ×8 (bandit-captain +2, erinyes +4, gladiator +3, knight +2, marilith +5, warrior-veteran +2, noble +2, pirate-captain «Riposte» +3) → `reaction {hitAgainst, attackKind melee}` + `modifyStat armor +N` event-scoped; Shield Guardian Protection → `whose ally, rangeFt 5`, +5 AC; Whirlwind of Sand → +2 AC (телепорт/осліплення лишаються нотою → PARTIAL); Lich Protective Magic → FULL через відомий Shield; black-pudding: здібність Split помилково названа «Parry (Reaction)» — виправити назву. Goliath Storm's Thunder — якщо раса має структуровану опцію.
- Grim/HOMM — лише рядки, які `damageTaken`-реакція робить FULL (звірка з `gap-grim.md`/`gap-homm.md`).
- `verdicts.json` + `coverage-after.md` + `pnpm content:coverage` до/після.

## Тест-кейси

1. Shield: влучання 17 проти КЗ 15 → вікно → `react` → повтор: той самий кидок, промах; ефект +5 діє до кінця раунду; слот і реакція витрачені.
2. Мультиатака: Shield на 2-й атаці — 1-ша атака на повторі не змінюється.
3. Parry: +N лише проти цієї атаки (наступна атака бачить базовий КЗ); лише melee.
4. Реактор без реакції / incapacitated / без слота / поза дальністю / без видимості — офера немає, вікна немає.
5. Два реактори на одному приводі — обидва в `offers`, застосування в порядку ініціативи; `pass` одного не закриває вікно іншого.
6. Таймаут: `expire` після дедлайну → повтор без реакцій; раніше дедлайну → 422 `retryAfterMs`.
7. Hellish Rebuke: `damageTaken` → каст у `eventActor`; реакція на шкоду від здібності, запущеної подією (`depth>0`), не пропонується.
8. Крит не дає офера `hitAgainst`; spell-атака дає.
9. Дельта відповіді: `pendingChoice` + змінені учасники; гравцям — без DM-оферів.
10. Зворотна сумісність: заклинання з `cost:'reaction'` без `reactionOn` і здібності без тригера `reaction` поводяться як раніше; Counterspell-вікно без змін (регресійні тести counter).
11. Повтор з crit-choice: офер реакції + DM-вибір крита в одній дії — обидва розв'язуються, результат детермінований.
