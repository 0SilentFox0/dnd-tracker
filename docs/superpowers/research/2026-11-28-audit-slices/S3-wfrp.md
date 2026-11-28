# S3-wfrp: аудит systems/wfrp (main 8e5a03984)

База: `2026-11-18-reaudit-slices/S5-wfrp.md` (d871500da). З тих пір wfrp виросла вдвічі: 464 файли, +40 201 / -1 578 рядків (`git diff --stat 3fdfcfeed HEAD -- systems/wfrp`).

## 1. Оцінки

| Критерій | Було | Зараз | Чому |
|---|---|---|---|
| Якість коду | 7.5 | 6.5 | 386 src-файлів, 39 520 LOC (тести 270 файлів, 47 985 LOC). Каст `as unknown as` 7 (так само), `any` 0, `eslint-disable` 2. Але `rules/combat/resolve-attack.ts` виріс 357→1435 рядків, в ньому одна функція `resolveAttackCore` на 629 рядків. Файлів >500 рядків тепер 3 (було 1). |
| Декомпозиція | 7 | 6 | Конвеєри downtime лишились, але downtime-handler знову 629 (було 542), а `resolve-attack`, `cast-test` (функція ~295), `planPeriod` (~246), `MomentumPanel` (308, 10 `useState`) стали god-юнітами. Шарування route→api→hook→UI дотримане (див. п.4). |
| Дублювання / перевикористання | 7 | 6.5 | Однойменних клонів з d20 нема (за S5; не перевіряв повторно). Нове: повторювані преамбули в `server/battle/*-mutation.ts` і 2 локальні реалізації `replace participant`. Core-kit використовується широко (107 імпортів `components/ui`, 37 `components/hud`). |
| Core↔systems розділення | 8.5 | 8 | Core називає wfrp лише в 9 файлах згенерованих коренів. Ratchet-файли `system-imports-exempt`/`system-literals-exempt` не містять wfrp. Мінус: 38 глибоких імпортів `@/lib/utils/abilities/engine/core/participants` і ~60 імпортів `lib/utils/battle/*` внутрішностей (див. п.4); 8 імпортів `components/battle/*` з UI. |

## 2. Знахідки

### Important
- **I1. `resolveAttackCore` ~629 рядків** (`rules/combat/resolve-attack.ts:807-1435`). Один файл змішує: вибір цілі/характеристики, парирування (`parryTargetOf`:145), fumble, blackpowder, aim, helpless, melee-ledger, breath, момент. Хелпери `withFumble/withBlackpowder/withAimSpent/resolveHelpless/withMeleeLedger/withBreathRoll` (425-760) уже винесені як функції, а ядро все одно 629 рядків лінійного коду. Виправлення: розкласти ядро на пайплайн кроків `resolve-attack/{target,gear,roll,effects}.ts` з спільним `ctx`, файл ≤400 рядків. Зараз це найбільший файл усієї системи і найризиковіший для змін (+1206 рядків з d871500da). Effort L.
- **I2. `server/downtime-handler.ts` 629 рядків, 6 прямих `prisma.*` + 3 `$transaction`** (рядки 86, 184, 194, 265, 402, 608). Минулий аудит радив розбити на `downtime/{load,persist,income}.ts`, цього не зроблено, файл виріс на 87 рядків. `setDowntime` 145-256 (~110), `passPeriod` 382-429, `undoPeriod` 596-629. Прямого юніт-тесту на handler нема (лише `wfrp-downtime-e2e`). Виправлення: винести `loadActiveHeroes/loadCareerStatuses/persistPeriod/persistUndo` у `server/downtime/repo.ts`, лишити handler оркестратором. Effort M.
- **I3. Функції >120 рядків (достовірні, `export function`)**: `wfrpCastTest` `rules/magic/cast-test.ts:115` (~295 за еврист.), `planPeriod` `rules/downtime/plan-period.ts:213` (~246), `DowntimeTab` `ui/downtime/DowntimeTab.tsx:24` (~232), `disengageMutation` `server/battle/disengage-mutation.ts:76` (~187), `IdentityStep` `ui/creation/IdentityStep.tsx:19` (~178), `movementMutation` `server/battle/movement-mutation.ts:90` (~176), `createWfrpDraft` `server/draft/create-wfrp-draft.ts:30` (~175), `AdvancementTab` `ui/AdvancementTab.tsx:35` (~174), `StatsStep` (~144). Вимір евристичний (від рядка оголошення до першого `}` у колонці 0, перевірено вручну для `resolveAttackCore`); у файлах з кількома top-level `const` межі можуть бути завищені. Виправлення: UI розбити на секції-компоненти, rules на кроки. Effort M.
- **I4. `ui/battle/MomentumPanel.tsx` god-component**: 308 рядків, 10 `useState`, хук `useMomentumPanel` 217 рядків з повернутим об'єктом ~94 рядки (`hooks/useMomentumPanel.ts:124`). Локальна константа стилю `btn` (рядок 19) замість `Button`-варіанта з kit. Виправлення: розбити на `SprintSection/ChargeSection/AimSection/DefendSection`, стани відкриття звести в один reducer/`useDisclosure`. Effort M.
- **I5. Прогалини тестів по назві файлу**: `server/draft/create-wfrp-draft.ts` (175-рядкова функція) без тесту за іменем (0 збігів). Решта handlers мають по 1 згадці, ймовірно e2e. Співвідношення тест/код LOC 1.21 (було 1.14), тож загалом краще. Виправлення: юніт на `createWfrpDraft` (вибір species/career, rollback). Effort S.

### Minor
- **M1. Каст-щільність**: `as unknown as` 7: `rules/slots.ts:88,93,105,109`, `rules/traits/recipes.ts:41` (`trait = e as unknown as Effect`), `rules/downtime/read.ts:191` (`PeriodSnapshot`), `index.ts:94`. Звичайних `as X` 111, найбільше `rules/percentile/fortune.ts` (10), `rules/slots.ts` (8), `ui/icons/index.ts` (5), `ui/corruption/GrantCorruptionDialog.tsx` (4), `ui/battle/CastTestBody.tsx` (4). Той самий список, що в S5, не виправлено. Виправлення: Zod-схема для snapshot/slot, `fortune.ts:79` (`raw as Record`) замінити на `isRecord`.
- **M2. Повторювані preamble у battle-мутаціях**: перевірка `edition.momentumModel !== 'participant'` у 3 файлах (`disengage-mutation.ts:82`, `momentum-mutation.ts:71`, `movement-mutation.ts:98`) + ще `state-parts.ts:97`, `resolve-attack.ts:795`, `move-end.ts:42`; `requireActor`-виклик 22 рази у 11 мутаціях з однаковими трьома повідомленнями (`BATTLE_PARTICIPANT_NOT_IN_BATTLE/FORBIDDEN/ACTION_USED`, `disengage-mutation.ts:85-89`). Виправлення: `server/battle/own-turn.ts` (вже існує) розширити хелпером `requireOwnTurnActor(ctx, body)`, плюс `assertParticipantMomentum(ctx)`. Effort S.
- **M3. Локальні `replace participant in list`**: `server/battle/disengage-mutation.ts:115-118` і `rules/conditions/end-test.ts:36`; перевірити наявність у `lib/utils/battle/participant/helpers` (там `applyMainActionUsed`). Виправлення: один хелпер `replaceParticipant`.
- **M4. `// eslint-disable react-hooks/exhaustive-deps`** `ui/spells/SpellMagicFields.tsx:44`, `hooks/useArtifactStatsDraft.ts:73`. Виправлення: стабілізувати залежності (reducer/ref).
- **M5. Імпорти UI з `components/battle/*`** (8): `DiceInput` і `attack/shared` перелічені в kit `docs/architecture/ui-layers.md:36`, тож дозволені. Не в переліку: `ui/dm/CareersPage.tsx` → `components/content-copy/ContentCopyButton`, `ui/MagicTab.tsx` → `components/spells/book/SpellBookPages` (перевірити в kit). Низький ризик.
- **M6. Власна D100-пара** `ui/battle/D100Input.tsx` (95) + `D100RollPicker.tsx` (122) + `D100RollBody.tsx` (105) + `D100RollTitle.tsx` (5) = 327 рядків поверх core `DiceInput`. Це може бути легітимний percentile-варіант, але варто перевірити, чи d20-`DiceInput` не параметризується (min/max/die). Не перевіряв порядково.
- **M7. Великі дані**: `rules/traits/passions.ts` 562, `rules/slots.ts` 420 (вдвічі більше за S5), `rules/tables/defaults.ts` 411 (дані). `passions.ts` має 20 top-level функцій, це логіка, не дані: розбити на `passions/{table,tick,effects}.ts`.
- **M8. `server/index.ts` 406 рядків** (було <300): в основному реєстр операцій, але має бути тонким; виділити `operations/*` (каталог вже існує).
- **M9. `ui-scale-exempt.json`** містить 2 файли wfrp (`ui/battle/DispelPanel.tsx`, `ui/creation/OptionCard.tsx`); `raw-controls-exempt` для wfrp тепер порожній. Погашати разом з I4.

## 3. Top 5 виправлень
1. Розкласти `resolveAttackCore` (629 рядків) на кроки в `rules/combat/resolve-attack/` (I1), L.
2. Вичерпати `downtime-handler.ts`: repo/persist/income + тест на `undoPeriod` (I2), M.
3. Розбити `MomentumPanel` + `useMomentumPanel` (I4), M.
4. Спільні хелпери для battle-мутацій (`requireOwnTurnActor`, `assertParticipantMomentum`, `replaceParticipant`) (M2/M3), S.
5. Розрізати `wfrpCastTest` і `planPeriod`; замінити 7 `as unknown as` на guard/Zod (I3/M1), M.

## 4. Вимірювання
- Файли src: 386, LOC 39 520; тести: 270 файлів / 47 985 LOC. Базова лінія: 263 / 20 544.
- Файли >500 рядків: 3 (`resolve-attack.ts` 1435, `downtime-handler.ts` 629, `passions.ts` 562). Файлів >300 рядків: 17.
- Функції >120 рядків: ≥9 достовірних (список в I3), загальний хвіст евристики 28 кандидатів >120 (завищено у файлах із кількома top-level const).
- Касти: `as unknown as` 7, `as any` 0, `as X` 111 (без тестів, без `as const`). `eslint-disable` 2, `@ts-` 0.
- Прямий `prisma` (з `@/lib/db`) у `server/`: 10 файлів / 30 викликів (downtime 6, career-handler 4, create-draft 5, content/careers 5, race-profile 3). Це серверний шар системи, шарування OK; в `rules/ui/hooks/api` prisma/`lib/server` не імпортуються (grep, лише 1 тест).
- Імпорти з core (без тестів): `lib/utils` 469, `lib/constants` 87, `types/battle` 65, `lib/server` 64, `components/ui` 107, `components/hud` 37, `components/systems` 23, `lib/hooks` 52 (characters 14, campaigns 11, common 10, battle 8, feats 6). Найчастіші глибокі: `lib/utils/abilities/engine/core/participants` 38, `lib/utils/battle/store` 19, `battle/pipeline/run-battle-mutation` 19, `battle/log/lines` 14, `battle/common/{new-action,control,attack-kind}` 11/11/10, `server/characters/{access,operation-runner}` 10/8.
- `@/lib/api/*` в `systems/wfrp`: 11 імпортів, усі `client`/`system`/`battle-ops` з `systems/wfrp/api/*` і `draft-form-helpers.ts` (`ApiError`); UI/hooks fetch не викликають (grep `fetch(` нема в ui/hooks).
- Core називає wfrp лише у 9 файлах (generated roots: `lib/server/systems/registry.ts`, `lib/utils/rules/systems/{meta,registry,sections,rules-presets}.ts`, `lib/utils/content/import/fields/system-specs.ts`, `lib/utils/abilities/schema/system-effects.ts`, `components/systems/{registry,install}.ts`). Імпортів інших систем у wfrp: 0. Стан модуля пишеться лише через `defineSlot('wfrp', ...)` у `rules/slots.ts` (прямих `.ext` читань поза ним нема).
- Не перевірено: jscpd-клони, покриття у %, межі функцій парсером AST (лише регекс).
