# Атаки нагоди як механіка (частина 1в)

**Spec:** [конструктор правил](../specs/2026-12-26-campaign-rules-constructor-design.md), рядки «Атаки нагоди» і «Пресети й шаблони». Зразок: відсіч (`mechanics/ready/catalog.ts`, `attack-phase/strike-back.ts`, `attack/__tests__/counter-blow/`).

**Goal:** готова механіка `opportunity` дає ті самі удари, що й модуль `systems/opportunity`; ДМ може її змінити або зібрати власну на тому самому тригері. Модуль видаляється лише після «так» власника.

## Рішення

1. Тригер ядра `opportunity { on: 'leaveReach' | 'critical' | 'any' }`; власник = той, хто дістає нагоду. `leaveReach`: ворог посеред руху виходить із досяжності ближнього удару. `critical`: критичний ефект `provoke_opportunity_attack` по власникові.
2. Ефект `freeStrike { usesReaction }` лише просить удар (як `strikeBack`), б'є виклик. Кидає завжди сервер: посеред руху черги перевірок немає. `usesReaction` діє для `leaveReach`; удар за `critical` реакції не бере й не перевіряє, як зараз.
3. Обхід шляху живе в ядрі: `lib/utils/battle/actions/leave-reach.ts`. Геометрія, огляд, ворожість, `inTow` і `DISENGAGED` вирішують, чи є подія; `NO_FREE_ATTACKS`, зачарування рушієм і реакція (`reactions.blocker`) вирішують, чи б'є `freeStrike`.
4. Шов бази: `RuleSystemActions.meleeStrike?(p): { attack, reachCells } | null`. Дає `d20` (`pickMeleeAttack`, `D20_REACH`); її `move` викликає обхід. База без шва тригера не пропонує.
5. Критичний ефект: удар вважається «відповіденим» (`handled`), якщо власник має механіку на `critical`, навіть коли вдарити нічим. Відсіч тоді не відповідає, як зараз.
6. Готова механіка: `rolls: 'auto'`, `on: 'any'`, `usesReaction: true`, для всіх. Пропонує `d20` (`offers`). `replaces: 'opportunity'` вмикає задача 4, до того наявні кампанії не змінюються.
7. Вимкнено в розділі «Дії» (`actions.opportunityAttacks: false`) → механіка є, але вимкнена. **Відмінність:** модуль у такій кампанії однаково відповідав на критичний ефект; механіка мовчить. У таблицю власникові.

## Global Constraints

- Ядро не називає системи й модуля. Порядок викликів `rng` той самий: подія без удару його не чіпає.
- Повідомлення `battleActions.opportunity.attack`, тип дії `opportunity` і журнал лишаються ті самі: це збережені дані.
- Виконавець запускає лише свої файли, `--maxWorkers=3`. `tsc`, ratchets, повний прогін, браузер: координатор. Тексти uk і en разом. Коментарі мінімальні, англійською. Без push.

### Task 1: Записати відповіді модуля (до будь-якої зміни коду)

**Files:** Create `lib/utils/battle/actions/__tests__/opportunity/{kit,cases}.ts`, `recorded.json`, `parity.test.ts`

- Через справжній вхід (`move-mutation`, `attack-mutation`); каркас `Fight` узяти з `counter-blow/kit.ts`, спільне винести, не копіювати.
- Таблиця: один і два вороги; довгий шлях повз кількох; реакція витрачена; недієздатний; лише лук; довга зброя; великий розмір; гекси; стіна закриває огляд; `NO_FREE_ATTACKS`; відступ; зачарований рушієм і кимось іншим; рух усередині досяжності; рушій падає (клітинка зупинки, витрата руху); тягне схопленого; союзник; перемикач вимкнено; модуль прибрано; критичний ефект із реакцією й без, без зброї, з `NO_REACTION`, разом із відсіччю.
- 200 випадкових боїв із сталими зернами на `dnd5e` і на `homm` (рухи й атаки впереміш), компактно: хеш кожного бою.
- [ ] Запис, потім звірка з модулем: нуль відмінностей. Commit `test(rules): record the opportunity module's answers`

### Task 2: Тригер, ефект, обхід

**Files:** Create `battle/actions/leave-reach.ts`, `abilities/registry/effects/free-strike.ts`; Modify `abilities/schema/{triggers,effects/effects}.ts`, `abilities/registry/{trigger-rows,effects/index}.ts`, `abilities/engine/core/types.ts`, `types/abilities.ts`, `rules/systems/types/actions.ts`, `systems/d20/rules/actions/movement.ts`, `battle/attack-phase/after-strike.ts`, `messages/{uk,en}/{abilityRegistry,abilityEditor}.json`

- Прохання на удар обробляє виклик одразу після події, один удар на одну нагоду; ліміт уміння повертається, якщо вдарити не вдалося (`refundUse`, як у `strike-back.ts`).
- [ ] Тести: власна механіка на `leaveReach` без удару (накласти стан) спрацьовує; `freeStrike` без реакції б'є двічі за раунд; дві механіки = один удар; ліміт повернуто; `spell` не приймає `freeStrike`; описи uk і en.
- [ ] Commit `feat(abilities): a trigger for a foe that leaves the reach`

### Task 3: Готова механіка й порівняння

**Files:** Modify `rules/mechanics/{ready/ids,ready/catalog,mechanic-conflicts,mechanic-templates}.ts`, `systems/d20/meta.ts`, `messages/{uk,en}/rules.json`

- Попередження, коли ввімкнено і модуль, і механіку.
- [ ] `parity.test.ts`: ті самі випадки й бої з механікою замість модуля проти `recorded.json`; кожна відмінність названа. `counter-blow` parity проходить без змін.
- [ ] Commit `feat(rules): attacks of opportunity as a ready mechanic`

**Зупинка:** таблиця відмінностей власникові.

### Task 4: Видалення модуля (лише після «так»)

За зразком `07882ef763` і задачі 9 етапу 4: `replaces`, `RETIRED_MODULES`, пресети `dnd5e` і `homm` (`mechanics`), `actions.opportunityAttacks` прибрати з розділу й зі сховища при читанні, тип дії `opportunity` і ключі журналу в `d20`/ядро, перемикач із «Дій», усі письменники з таблиці задачі 15, початі бої (`upgradeReadyMechanics`), шаблони в git, ratchets, документація. `dnd5e` є типовою системою: знімки істот і героїв отримують одну механіку, решта побайтно та сама.
