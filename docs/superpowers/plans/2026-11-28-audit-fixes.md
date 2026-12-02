# План: закриття знахідок аудиту 2026-11-28

Джерело: `docs/superpowers/research/2026-11-28-code-audit.md` (далі «звіт», посилання `§3 п.N`), деталі по зонах у `research/2026-11-28-audit-slices/*.md`. Ціль: повернути виміри до ≥8 (якість, декомпозиція, reuse) і межу core↔systems до ≥8 без зміни поведінки. Усі смуги — чистий рефакторинг: публічна поведінка, API-відповіді, схема БД і прод-дані не змінюються (виняток — смуга 7, вона має окремий spec).

## Загальні правила для всіх смуг

- Кожна смуга — окремий worktree і гілка від локального `main`: `../dnd-tracker-q<N>`, `refactor/q<N>-<slug>`. Головну теку не чіпати (там може працювати інша сесія; сторонні файли `15`, `battle`, `world` у корені не видаляти).
- Порядок: **Q0 першою й окремо** (чіпає файли багатьох зон). Після мерджу Q0 — Q1…Q6 паралельно. Q7 — лише після мерджу Q2 і Q5, і спочатку spec.
- Поведінка не змінюється: перенос коду — механічний, з тими самими тестами. Якщо під час розбиття знайдено баг — записати в «Хвости» смуги, не лагодити мовчки.
- Розміри-цілі: функція ≤120 рядків (оркестратор фаз ≤80), файл ≤500, хук ≤300, компонент ≤250. Нові файли розбиття кладуться в теку з іменем вихідного модуля (`resolve-attack/` поруч із колишнім `resolve-attack.ts`), публічний імпорт зберігається через `index.ts`.
- Перевикористання: канонічні примітиви вже є — `lib/utils/common/{clamp,is-record,format(signed)}.ts`, `lib/hooks/common/{storage-value(createStorageValue),useEscape}.ts`, `removeEffects` у `lib/utils/battle/conditions/query.ts:112`. Нових дублікатів не створювати.
- Ratchet-файли (`ratchets/*.json`) лише зменшуються. Після rebase на свіжий `main` — регенерувати, не мерджити вручну.
- Тести: агенти-виконавці тести пишуть/переносять, але не запускають; одна повна `pnpm test:run` наприкінці смуги + `pnpm exec tsc --noEmit` + `pnpm cycles` + `pnpm lint:dirs --changed main`. Ревʼю — одне фінальне Opus-ревʼю на смугу, без поетапних.
- Перевірка наживо (глобальне правило): після гейтів — live-run уражених екранів через Sonnet-субагента (`next build && next start`, не `next dev`), з бойовою кампанією d20 і wfrp, де смуга чіпає бій.
- Кожна задача відмічається `[x]` у цьому файлі в тому ж коміті, що й робота, з хешем.
- Мердж у `main` і push — лише після «так» власника.

---

## Q0. Швидкі виправлення й ворота (S×6 ≈ M) — `refactor/q0-gates`

- [x] **Q0.1 removeEffects** (486293b97) — refactor(q0): removeEffects for direct activeEffects filters (§3 п.17). Замінити прямі `activeEffects.filter` на `removeEffects` у `lib/utils/battle/d20-rider/held.ts:46`, `lib/utils/battle/actions/effects.ts:86`, `systems/deathsaves/rules/state.ts:77`, `lib/utils/battle/participant/fallen.ts:14`. Тест: ефект із привʼязаним (`linkedTo`) знімається каскадом в кожному шляху.
- [x] **Q0.2 Ratchet не приймає ріст** (314c91e2c) (§3 п.4). `scripts/shared/system-ratchet.ts` `writeSnapshots` (`:526-556`): `--write` відмовляє (exit 1, список файлів), якщо будь-який лічильник/файл росте; явний `--allow-growth "<причина>"` друкує рядок `Ratchet-growth: …` для повідомлення коміту. Те саме правило для `props-budget-exempt` і `ui-scale-exempt` генераторів, якщо вони мають `--write`. — refactor(q0): ratchet --write refuses growth
- [x] **Q0.3 pre-push без нових залежностей** (ca06eade2). `scripts/git-hooks/pre-push`: `pnpm cycles` + system-ratchet у режимі check (surface/literals/imports) + `tsc --noEmit` на змінених (або повний, якщо ≤90 с). Скрипт `pnpm hooks:install` = `git config core.hooksPath scripts/git-hooks`; згадати в `CLAUDE.md` → Commands. CI не робимо (власник відклав). — refactor(q0): pre-push hook
- [x] **Q0.4 Owned i18n-namespace-и** (28df43370) (§3 п.1). Сканер: namespace, оголошений у `systems/<id>/meta.ts` як власний, не можна вживати з ядра (новий ratchet-тест). 21 використання: ключі, які описують ядрові події (reject, thorns, move-self, hp-ефекти, `effects.ts`), переїжджають у core-namespace (`battleLog.*`); ті, що справді модульні (`lairLog.*`, `moraleLog.*`, `inspirationLog.*`, `retaliationLog`, `skillTree.placement.*`), повертаються з системи як ключ через наявний слот/хук (`systemUiOf`/`ruleSystemOf`), ядро лише рендерить. Ключі в `messages/{uk,en}` переносяться, старі видаляються. — refactor(q0): Q0.4 core keys back to core namespaces, module keys via slots, owned-namespace ratchet
- [x] **Q0.5 Примітиви** (b909f8a8b, частково — див. Хвости Q0) — refactor(q0): canonical primitives, clamp ratchet, useNow, useHudVisibility on createStorageValue (§3 п.19). Локальні `clamp`/`signed`/`isRecord` → канонічні (`stamp-snap.ts:12`, `TablesSection.tsx:23`, `damage-breakdown.ts:11`, `choice-help.ts:24` + решта з S7). ESLint `no-restricted-syntax` на `Math.min(Math.max(` у нових файлах з baseline-винятками (ratchet, лише зменшується). Storage-хуки `useHudVisibility`, `useBattleViewMode`, `useFogMemory` → `createStorageValue`; 10 ручних Escape-слухачів → `useEscape`; 3 `setInterval`-годинники → новий `lib/hooks/common/useNow.ts` (один інтервал, параметр кроку).
- [x] **Q0.6 Дрібниці** (74cf34580, частково — див. Хвости Q0). `lib/hooks/account/keys.ts`; розділ Ratchet у `docs/architecture/rule-systems.md`; `lib/utils/api/api-auth.ts` не імпортує `@/lib/db` (через `lib/server`), якщо це не тягне цикл. — refactor(q0): account keys, ratchet docs (api-auth db import skipped)

Приймання: ratchet-тест owned-namespace зелений з 0 винятків; `system-ratchet --write` на штучному рості падає; pre-push проходить на чистому дереві ≤2 хв.

### Заміри Q0

Записи в `ratchets/*.json` (до `ea2cb7955` → після HEAD):
- Без змін: cyrillic 3, grid-square-only 13, i18n 11, cycles 0, props-budget 6, raw-controls 0, system-imports 0, system-literals 3, system-surface 364 → 362, ui-layers 0, ui-scale 68.
- Новий `clamp-inline-exempt.json`: 130 файлів (лише зменшується).
- Owned-namespace порушення: 21 → 0 (тест `system-owned-namespaces`, без винятків).
- Рядки: `useHudVisibility.ts` 129 → 94, `useAudioPosition.ts` 37 → 28, `use-counter-window.ts` 203 → 196, `useTurnTimer.ts` 91 → 84, `held.ts` 53 → 46; зросли `fallen.ts` 53 → 65 (каскад `removeEffects`) і `system-ratchet.ts` 566 → 649 (сканер owned-ns, no-growth). Загалом 77 файлів, +1363/-324 (з тестами й `clamp-inline-exempt.json` 392 рядки).

### Хвости Q0

Що лишилось від Q0.5/Q0.6 і чому (семантика відрізняється — механічна заміна змінила б поведінку):
- Два storage-хуки `useBattleViewMode` і `useFogMemory` не переведені на `createStorageValue`.
- ~24 ручні Escape-слухачі не переведені на `useEscape` (зроблено 1). Ідея: опція `useEscape` для window-цілі без `preventDefault`.
- Локальний `signed` у `TablesSection.tsx` лишився (інша семантика знаку); `damage-breakdown.ts` так само.
- Інші локальні `clamp` з іншою семантикою (діапазон/округлення) не замінені.
- `TurnCountdown` має власний інтервал — не на `useNow`.
- 130 inline-clamp файлів зафіксовані в `ratchets/clamp-inline-exempt.json` (лише зменшується), а не виправлені.
- `lib/utils/api/api-auth.ts` лишає імпорт `@/lib/db`: перенос порушує ratchet `utils-no-server-imports`, а перенос файла зачіпає 159 імпортерів.

Примітки щодо поведінки:
- `clearFallenEffects` через `removeEffects` повертає maxHp при зніманні виснаження під час падіння (раніше maxHp лишався зменшеним без ефекту). Ефекти з `keepsWhenDown` виживають, навіть якщо привʼязані до знятого.
- `useHudVisibility` на `createStorageValue` отримав синхронізацію між вкладками.

Відкладені дрібниці фінального рев'ю:
- M4: ріст `ratchets/*.json` ручною правкою не ловиться (порівняння з `main` відсутнє).
- M5: `counterOutcome` мовчки губить рядок відповіді без `label.result`; opportunity посилається на ключ `retaliationLog.result`.
- M6: `noLair.toggleRef` пише в лог оманливий рядок для прямого PATCH без модуля lair (краще 4xx).
- M12: cycles-ratchet рахує ріст лише за входженням файлів у SCC.

## Q1. Бойовий рушій (M–L) — `refactor/q1-engine`

- [x] **Q1.1 castSpell** (§3 п.11, `lib/utils/battle/spell/cast/index.ts:82`, 608 р.) → фази в `spell/cast/`: `prepare-cast-test.ts`, `pay-cost.ts`, `begin-sustain.ts`, `resolve-effects.ts`, одна `fizzle.ts` (зняти клон `:398-411`↔`:414-428`). `castSpell` — оркестратор ≤80 р. (668739284)
- [x] **Q1.2 counter-window** (§3 п.13, `counter-window-mutation.ts:91`, 329 р.) → `open.ts`/`resolve.ts`/`deps.ts` з явним об'єктом `deps`; слоти заклять (`:52,79-86`) читати через `ruleSystemOf(...).magic`, а не напряму (підготовка до Q7). (0c94777f8; слоти лишені в одному хелпері `deps.ts:slotKeyFor` — шов магії не має еквівалента, Q7)
- [x] **Q1.3 run-battle-mutation** (`pipeline/run-battle-mutation.ts:316`, 287 р.) → фази guard/load/apply/persist/emit, кожна ≤80. (746ae1776)
- [x] **Q1.4 spell-targeting.ts** (746 р., `resolveRaw:409` 231) → обробник на форму цілі (`self/single/area/line/cone`) у `spell/targeting/`, мапа обробників. (2f9b77d36)
- [x] **Q1.5 map-scene.ts** (790 р.): планувальник взаємодій з правилами атаки → `lib/utils/battle/interaction/`; у `grid/` лишається геометрія. (df6fad350)
- [x] **Q1.6 Дублі рушія**: `participantDistance(a,b)` замість 7 обгорток; `reanchorTurnIndex` один (з `patch-participant-mutation.ts:160-170`, `add-participant-mutation.ts:237-256`, `maze/maze-tunnel.ts:50-60`); спільна частина `add-participant`↔`refresh-sources` (`:63-87`↔`:30-54`); `persist-consumables`↔`persist-ingredients`; non-null `!` у `plan-update-mutation.ts:35`, `spell/cast/extension.ts:21,29,35` → явні guard-и. (668739284, aff6dd51e, ff39c053a, 2b147cfb3, ada14247c, 84f4ccecf)
- [x] **Q1.7 from-character.ts** (800 р.) → `from-character/{stats,attacks,spells,resources}.ts`. (4661c1543)

Приймання: у `lib/server` 0 функцій >150, у `lib/utils/battle` 0 >120 серед торканих; поведінкові тести рушія зелені без змін очікувань; sweep бою (якщо є профіль для prodcopy — з «так» власника на БД).


### Заміри Q1

Файли (рядки, до `5013ba041` → після): `spell/cast/index.ts` 689 → 102; `counter-window-mutation.ts` 419 → 74 (+ `answer.ts` 191, `resolve.ts` 200, `deps.ts` 71); `pipeline/run-battle-mutation.ts` 684 → 108 (+ 7 файлів у `run-battle-mutation/`); `spell/spell-targeting.ts` 746 → 23 (+ `targeting/`, найбільший `resolve.ts` 268); `grid/map-scene.ts` 790 → 66 (+ `interaction/`, найбільший `clicks.ts` 223); `participant/from-character.ts` 800 → `from-character/` (найбільший `stats.ts` 264, `index.ts` 136); `spell-mutation.ts` 249 → 249.

Функції: `castSpell` 608 → 78; `createCounterWindowMutation` 329 → 48; `runGuardedBattleOperationCore` 287 → 72; `resolveRaw` 231 → 48; `emitPhase` 106 → ≤80 (+ `sceneAfter` 31); `buildSpellPick` 157 → 90 (+ `pickShape` 100).

Ratchet: `clamp-inline-exempt.json` 130 → 129 файлів; `system-surface-exempt.json` сума без змін (6 → 3+3).

## Хвости Q1

- `participantDistance` живе в `grid/occupancy.ts`, а не в `geometry.ts` (geometry не може імпортувати occupancy: цикл). Не замінено, бо семантика інша: `spell/anchored-zone.ts:62` (позиції підмінені, не участників), `systems/wfrp/rules/traits/frenzy.ts:23` (від клітинки, не від учасника); `withinFeet` не додавався. `berserk.ts` лишив власний тай-брейк (випадковий серед рівних), на відміну від `nearestTo`.
- `reanchorTurnIndex` обʼєднано для `patch-participant-mutation` і `maze-tunnel` (еквівалентні); `add-participant-mutation.ts:237-256` — не перепривʼязка, а вставка з умовним `turnIndex++` у циклі за ініціативою, лишено як є.
- `persist-consumables` тепер також читає колонки гаманця (`gold/silver/copper`) у `findMany` (спільний `loadSpendContext`); поведінка не змінилась.
- `maze-mutation.ts:3`: `mazeActionSchema` імпортовано, але не використано (eslint warning, не наш).
- Q7: `slotKeyFor` у `counter-window/deps.ts` читає `spellSlots`/`slotRestoreOrder`/`slotLevel` напряму, бо шов магії не має пошуку слота за рівнем; потрібен `magic.resource.slotKeyFor(level)` або подібне.
- M5: подвійний catch `planAudio` тепер у `pipeline/run-battle-mutation/persist.ts` і `pipeline-deps.ts` (поведінка збережена, не зведено в один).
- `reanchorTurnIndex` (`turn/reanchor-turn-index.ts`) відображає збережений `turnIndex` -1 у 0 (раніше `patch-participant` лишав -1); ніхто не пише -1.
- `grid/index.ts` лишає `export * from interaction` (≈25 споживачів імпортують `MapAim`/`deriveMapScene` тощо через `grid`); міграція на `@/lib/utils/battle/interaction` + ratchet — окремо.
- `persist-consumables`: вибірка гаманця (`gold/silver/copper`) та запис ratchet `system-surface` (6 → 3+3, сума та сама) лишено як є.


## Q2. wfrp (L) — `refactor/q2-wfrp`

- [x] **Q2.1 resolveAttackCore** (§3 п.9, `systems/wfrp/rules/combat/resolve-attack.ts:807`, 629 р.; файл 1435) → `rules/combat/resolve-attack/` кроками (тест, перевага, локація, броня, рани, критичний, наслідки), кожен ≤120; оркестратор ≤80. Розбито за фазами ranged/melee + steps/ (wounds/броня тут не живуть), інтерфейс AttackSetup. (a00264de0)
- [x] **Q2.2 downtime** (§3 п.14, `server/downtime-handler.ts` 629 р.) → `server/downtime/{repo.ts (усі prisma + $transaction), plan-period.ts, undo-period.ts, handler.ts}`; юніт-тести на `undoPeriod` і `planPeriod`. (24c41eb22)
- [x] **Q2.3 MomentumPanel** (308 р., 10 `useState`) → `useMomentumPanel` + секції. (3a02f5fd5, b7788f0ae — незалежні відкриті секції відновлено)
- [x] **Q2.4 Преамбули/дублі**: `requireOwnTurnActor` (×22), `assertParticipantMomentum` (×6), `inflictWounds` через канон `rules/combat/direct-damage.ts:35` (4 копії); `wfrpCastTest` (~295) і `planPeriod` (~246) на кроки. planPeriod — 219dd6324; преамбули 66b3ee59c, wfrpCastTest dde968a51; inflictWounds-копії залишено (див. хвости)
- [x] **Q2.5 Касти/дрібне**: 7 `as unknown as` у `rules/slots.ts:88-109` → типізовані геттери слотів; `server/index.ts` 406 → підфайли; тест `createWfrpDraft`; `RestBadges` спільний з d20 через core-kit, якщо форма однакова (інакше — хвіст). Частково: `slots.ts` — єдиний `shapeOf`, `read.ts`/`index.ts` без `unknown`, `recipes.ts:41` лишено (див. хвости); `server/index.ts` 406→75 (`routes.ts`, `battle-routes.ts`); `createWfrpDraft` на кроки + тест; `RestBadges` не спільний (хвіст). `traits/passions.ts` 562 → `passions/{table,tick,effects,index}.ts` (найбільший tick 384). (d6115a151, passions 19c985856)

Приймання: жодного файлу wfrp >500, функції ≤120; тест/код LOC не нижче 1.21; live-run wfrp-бою (атака, каст, momentum) і downtime.

### Заміри Q2

Файли (рядки, до `42603ea92` → після): `rules/combat/resolve-attack.ts` 1435 → `resolve-attack/` (найбільший `melee.ts` 365, `ranged.ts` 312, `core.ts` 17); `server/downtime-handler.ts` 629 → `server/downtime/` (`handler.ts` ≤80 у `setDowntime`); `rules/traits/passions.ts` 562 → `passions/` (найбільший `tick.ts` 384); `rules/downtime/plan-period.ts` 458 → `plan-period/`; `rules/magic/cast-test.ts` 409 → `cast-test/`; `server/index.ts` 406 → 75 (+ `routes.ts` 29, `battle-routes.ts` 317); `hooks/useWfrpDraftForm.ts` 406 → 115; `ui/battle/MomentumPanel.tsx` 308 → `momentum/MomentumPanel.tsx` 152 (+ `useMomentumPanel.ts` 217 файл). Не-тестових файлів wfrp >300 рядків: 17 → 12 (жодного >500; було 3).

Функції: `resolveAttackCore` 629 → 7 (оркестратор; найбільша `meleeOnce` 81, `buildAttackSetup` 78); `wfrpCastTest` 295 → 69; `planPeriod` 246 → 14 (+ `plan-hero`/`duty`/`endeavours`/`finish`); `setDowntime` 103 → 80; `MomentumPanel` 287 → 125; `useMomentumPanel` (10 `useState` у панелі) → 109; `createWfrpDraft` на кроки, тіло 113; `useWfrpDraftForm` файл 406 → 115. `as unknown as` у `systems/wfrp` (без тестів): 7 → 2.

LOC wfrp: src 39520 → 42217, тести 48340 → 52011; відношення тест/код 1.22 → 1.23 (приймання «не нижче 1.21» виконано: код зріс на розбитті на +2697 рядків — імпорти/типи/сигнатури нових файлів — і це перекрито юніт-тестами розбитих модулів, +3671).

Ratchet: `clamp-inline-exempt.json` 129 → 128; решта без змін (`system-surface-exempt` 363 у 3, `props-budget` 64 у 6, `ui-scale` 82 у 68, `system-literals` 7 у 3).

Ворота: tsc, cycles, lint, 23890 тестів зелені; live-run: див. нижче.

### Хвости Q2

- Q2.5: усі залишкові функції >120 розбито (270190e50, aef00983b): `hooks/{useWfrpDraftForm,useMomentumPanel,useWfrpCanonPicks,useWfrpDraftPicks,useWfrpDraftRolls}` (+`useWfrpDraftModel`, `useWfrpDraftCatalog`, `useWfrpIdentityDraft`, `draft-form-view`), `rules/{combat/mitigate,slots,equipment/guard,conditions/apply,sheet-test,magic/miscast,corruption/plan-grant,creation/canon,advancement/migrate-w6,traits/psychology}`, `server/battle/{disengage,movement,intimidate,grapple,momentum}-mutation`, `ui/{AdvancementTab,AdvancementEditor,SkillAdvancesEditor,SystemConditionsDialog,downtime/DowntimeTab,downtime/EndeavourPicker,creation/{IdentityStep,StatsStep,WfrpDraftForm,SpeciesProfileEditor},spells/SpellMagicFields,rules/TableEffectFields,equipment/{QualityListEditor,WeaponFields},careers/CareerTierFields,advancement/CareerPanel,dm/CareersPage,battle/CastTestBody,battle/momentum/MomentumPanel,corruption/GrantCorruptionDialog}`; жодна функція wfrp >120, файлів >500 немає.
- Q2.5: `rules/traits/recipes.ts:41` `e as unknown as Effect` лишено — wfrp-ефекти не входять до ядрового `Effect`; потрібен спільний тип/реєстр ефектів. `slots.ts` `shapeOf` — один контрольований каст замість валідації (Zod змінив би поведінку).
- Q2.5: `RestBadges` wfrp (fortune/fate з `SHEET_SLOT`) і d20 (exhaustion/inspiration з `sheet.rest`) мають різну форму даних, спільного kit-компонента немає.
- Q2.4: `inflictWounds` не замінено в `server/battle/grapple-mutation.ts` (є location), `rules/combat/resolve-attack/steps/fumble.ts` (інший applyDamageConsequences без round) та `rules/magic/miscast.ts:109` (before з припаркованим channelledSl, без isActive) — семантика різна, не дубль.
- Q2.4: `requireOwnTurnActor` не застосовано в `frenzy`, `passion`, `channel`, `dispel`, `fortune-condition` (інші повідомлення/порядок перевірок/anyTurn); `assertParticipantMomentum` лише в disengage/movement/momentum (решта `momentumModel` — не throw-преамбули).
- Q2.1: `resolveAttackCore` розбито за фазами ranged/melee (`setup.ts` → `ranged.ts`/`melee.ts`), а не за кроками плану: броня/рани/критичний уже живуть у `mitigate`/`damage`.
- Q2.3: після ревʼю `MomentumPanel` відновлено незалежні відкриті секції (b7788f0ae). Фінальне ревʼю 0C/1I/7M виправлено в `fb7bd1b87`; simplify — `7ef6e38f5`.
- Live-run 2026-12-01 (prodcopy, тестова кампанія «ТЕСТ Q2 Grim» з шаблону Grim d100, видалена): старт бою, мелі, ranged, ходи, простій (план/минув період/відкат), анкета й «Розвиток» — ок; Momentum — дві секції відкриті одночасно, «Цілитися» виконано (стан «Спринт» після дії не перевірено); каст не завершено (у тестових героїв нема заклинань, DM-закляття зупинилось на виборі цілі). Звіт `.superpowers/sdd/2026-11-28-audit-fixes/live-run.md` (локальний).
- `/dm/battles/new` при прямому заході: «No definition for base module: d20» (3/3), «Спробувати ще раз» лікує. Смуга Q2 поза `systems/wfrp` змінила лише `ratchets/clamp-inline-exempt.json` — ймовірно, наявне на main; не лагодилось.
- Панель Momentum лише в редакції «Канон 5e» (токен-бульбашка героя), `MyHeroPanel` поза тестами не змонтований — так само на main.

## Q3. World / мапи (L) — `refactor/q3-world`

- [x] **Q3.1 Світ DM** (ebd390da0; виконано: page-client 959→89 рядків, 11 компонентів у components/world/editor/page/; useWorldEditorPage → композер 141 рядок + editor-page/ (useWorldSelection, useWorldDialogs, useWorldEditorData, …); setState під час рендера замінено похідним станом + ефектом) (§3 п.10): `app/campaigns/[id]/dm/world/page-client.tsx` (959) → layout-компоненти в `components/world/editor/` (≤250 кожен); `useWorldEditorPage` (483) → `useWorldSelection`, `useWorldDialogs`, `useWorldEditorData`; прибрати setState під час рендера (`:70-90`) — похідний стан або ефект з ключем.
- [x] **Q3.2 WorldMapView** (e35b1ad56; виконано: WorldMapView 800→~150 рядків; хуки useWorldMapGeometry/useWorldMapGestures/useWorldMapMarkers у lib/hooks/world/map-view/, чисті хелпери lib/utils/world/map-box.ts, підкомпоненти і WorldMapContext у components/world/map/view/; props heroes/enemies/dragHeroes згруповано в `units` — запис у props-budget 14→12) (`components/world/map/WorldMapView.tsx:194`, 607) → `useWorldMapGeometry`, `useWorldMapGestures` + підкомпоненти; повернути запис у `props-budget-exempt` (12→14 назад ≤12).
- [x] **Q3.3 Один fog-конвеєр** (4dd6ba5a5; виконано: спільний хук `useFogCanvas`/`useCloudMotion`, чисте полотно-математика в `lib/utils/canvas/fog/{reveal-carve,reveal-mask,world-fog-painter,fog-canvas}`; DPR-кап — параметр: 2 світ / 1.5 бій; WorldFog 558→165, FogSurface 315→281) (§3 п.18): `lib/hooks/common/useFogCanvas.ts` (або `lib/utils/canvas/fog/` — врахувати новий untracked `hero-fog.ts` з іншої сесії, якщо вже в `main`) для `WorldFog.tsx` і `battle/map/fog/FogSurface.tsx`; один DPR-кап (параметр).
- [x] **Q3.4 Один undo-стек** (2df95ddd7; виконано: `useUndoStack<T>` у lib/hooks/common, `useMapArtEditor` розбито на підхуки в `map-art-editor/`, composer 101 рядок): `lib/hooks/common/useUndoStack.ts` для `useMapArtEditor` (`:110-284`) і `useTileEditor` (`:64-132`); `useMapArtEditor` (581) → підхуки (tools, selection, persistence).
- [x] **Q3.5 Камера** (b2990e34f; виконано: `clampAxisOffset` + `wheelDeltaPx` у viewport-math; camera.ts і useGraphViewport на них, табличні тести): одна математика viewport (`lib/utils/common/viewport-math.ts` як канон) для `battle/camera/camera.ts:65-77` і `useGraphViewport.ts:118-132`.
- [x] **Q3.6** (частково 038ed394e: WorldPlayClient + клон editor/play; WorldFog ≤300 4dd6ba5a5; library-service → підфайли 3a22116de) `WorldPlayClient.tsx:40-392` — дані в хук `useWorldPlayView`; клон `useWorldEditorPage:284`↔`useWorldPlay:70` → спільна функція; `lib/server/battle-maps/library-service.ts` (636) → підфайли; `WorldFog.tsx` (558) після Q3.3 ≤300.

Приймання: у зоні 0 файлів >500, функцій >120 ≤10 (було 61); live-run: редактор світу (точки, шари, туман, undo), map art (штамп, undo/redo), гравець на світовій мапі, туман у бою.

### Хвости Q3

Закрито на `fix/q3-tails` (2026-12-02): ревʼю Opus по `222cd3961^1..222cd3961` — 0 Critical/0 Important; `useUndoStack` (ref + дзеркальні прапорці) коректний, подвійний undo в тайлах тепер не дублює зміни; `useFogCanvas offscreen:'skip'` = старий життєвий цикл `FogSurface`; два `set-state-in-effect` у `useWorldSelection` виправдані (одна зайва рендер-ітерація лише при зміні `initialSelectedId`/`mapId`). Виправлено (75cd7e5d2): стабільні deps undo-стеку в `useArtHistory`/`useTileEditor`, rescale світу знову залежить від `mode`. `/simplify` (6b4fa08d5): `FogSurface` на спільний `clamp`. `world-map.md` оновлено. Повний `test:run` — 25071 passed; падіння «3 файли / 7 тестів» більше не відтворюються (зникли після злиття з perf/test-speed-2). Live-run на prodcopy — регресій не знайдено.

Лишилось:
- Флакі `components/battle/scene/__tests__/dock-click-through.test.tsx` (zoom-кнопки `hidden` через стан `useHudBlock('tools')`, що протікає між тестами у спільному воркері): впав у `--changed`-прогоні, окремо і в повному прогоні — зелений. Не Q3.
- Live-run: на desktop 1440×757 ініціатив-бар перекриває кнопки «−/+» камери бою (реальний клік не доходить). `MapCameraControls` Q3 не змінював — ймовірно старіше, перевірити.
- Live-run, не підтверджено: у режимі зони світу перший клік після `Z` ніби не додає вершину (підказка «(2)» після 3 кліків); «Почати арт» показує чорне полотно (старий фон лише на мінімапі) — порівняти з поведінкою до Q3; «Зір героїв» без токенів — туману на екрані DM не видно.
- Minor з ревʼю (не змінювалось): `useWorldSelection.select/setEnemyId` розносять застарілий `s.mapId` після асинхронного `onEnemy` (нешкідливо, як і раніше).
- Без змін: `WorldMapView` трохи >120 рядків, `FogSurface` setup-колбек ~115; `viewport-math.clampOffset` (crop) не на `clampAxisOffset` (float-хвіст); `wheelDeltaPx` лише в `useGraphViewport`; `library-service` без UVTT/міжкампанійного копіювання.

## Q4. Battle UI (M) — `refactor/q4-battle-ui`

- [x] **Q4.1 Підтеки `lib/hooks/battle/`** (42b1b7ad0; фактично scene/attack/spells/camera/map-tools/dm/fx/turn/dev, барель у корені) (115 файлів): `{scene,attack,spells,camera,map-tools,dm,dev}/` з барелем у корені (зовнішні імпорти не змінюються). Окремий коміт «move only».
- [x] **Q4.2 maze через реєстр режимів** (ac8e0a23d; виконано: слот `MapModeUi.ParticipantMark`, `useModeMarked`, `useModeActions`, `hasMapMode`, `openNeighbors`; ratchet `lib/__tests__/battle-core-no-mode.test.ts` + `ratchets/battle-core-no-mode-exempt.json`) (§3 п.8): ключі `battleDm.maze.*` у `ParticipantRow.tsx:72`, `dm/tools/ParticipantActions.tsx:106` (+дубль `maskedIds` `:108-110`), `useBattleActions.ts:73-74`, `grid/walls.ts:136`, `grid/map-library.ts:34` → слот `MapModeUi`/mode-hook; ratchet-тест: core не вживає namespace режимів.
- [x] **Q4.3 Декомпозиція** (bd2144d6c; виконано: useMapScene{Tools,Clicks,Model}, useMyTurn+MyTurnDialogs/ActionGrid, useConditionsForm, useCalibrationView+CalibrationSurface/NudgePad, useSceneChrome/useDesktopHud+SceneShared, deleteBattleAction; spellSlots-витік уже був прибраний Q7): `useBattleMapScene` (286), `MyTurnControls` → `useMyTurn` (і `hero.spellcasting?.spellSlots` `:149-153` через ruleSystem), `ConditionsDialog`, `GridCalibration` (240); `DesktopBattleLayout`↔`MobileBattleLayout` спільна частина; `ActiveBattleBanner`↔`BattleRow`.
- [x] **Q4.4 BattleSceneContext** (66 споживачів; 47df44a15): виміряно React-зондом (реальний `BattleScreen`, 6 учасників, `useMutation`-фікстура з `render-count.test.tsx`; зайвий рендер = споживач перерендерився, а прочитані ним поля контексту не змінилися). До: 654 рендерів споживачів, 387 зайвих = **59.2%** (вибір цілі 74.7%, intent 72.6%, pending 71.2%, дельта HP 36.8%) → >20%, тож контекст поділено: `useBattleSceneData` (вже був) + `useBattleSceneActions` (`{actions, anyPending}`, стабілізація по мутаціях) + `useBattleSceneIntents`, повний `useBattleScene` лишився для UI-хрому; 65 читачів переведено на вузькі хуки. Після: 264 рендерів, 63 зайвих = **23.9%** (вибір 52.9%, intent 36.5%, pending 30.3%, дельта 15.4%); усього рендерів −60%, зайвих −84%. Залишок — читачі `connection/playerView/toast/result/log` і 4 «scene»-хуки (useSpellBook/useSpellCastSubmit/useAttackWizard/useAttackSubmit), що тягнуть `result` → див. «Хвости Q4». Скрипт і сирі виводи: `.superpowers/sdd/2026-11-28-audit-fixes/q44-measure/`.
- [x] **Q4.5** (53cdb49cf) dev/demo-код (1533 р.) з прод-тек battle → `components/battle/dev/` під dev-прапором; FX: дублі `wing`/`leaf` → спільний примітив.

Приймання: live-run бою desktop + phone (DM і гравець), maze-бій.

### Хвости Q4

- Q4.4: після поділу зайвих рендерів 23.9% (>20%): наступний крок — 5-й контекст «UI-хром» (`selectedId/dialogs/connection/playerView/toast/result/log`, мемо по полях; зараз об'єкт `dialogs/log/toast/result` перестворюється щоразу) + перевід 4 «scene»-хуків (їхні хелпери типізовані `ReturnType<typeof useBattleScene>`). Вимір повторюваний: `.superpowers/sdd/2026-11-28-audit-fixes/q44-measure/`. Поки не робилось (виграш — ≈40 рендерів/дію з ~260).
- Q4 final review (відкладено): M1 `useBattleMapScene` читає повний `useBattleScene()` (tileChunks/tileVersion → Data, toast → chrome, лише selectedId швидкий) — додати до кроку 5-го контексту; M2 `ParticipantModeMark` малює позначки всіх режимів, а не активного; M3 ratchet `battle-core-no-mode` жорстко має `/maze/` (будувати з `MAP_MODE_REGISTRY`) і не скани `lib/hooks/battles`, `lib/server/battles`, `app/`; M7 `useStableActions` ставить стан під час рендеру (двічі рендерить контексти; `stabilize` мусить повертати `last`, коли нічого не змінилось; додати тест на зміну лише `isPending`); M8 порядок хуків у `useBattleMapScene` змінився (palette-exclusivity перед camera/view) — перевірити в live-run; M10 `useConditionsForm` має d20-літерали (`frightened/charmed/exhaustion/constitution`) у core-хуку — брати з `conditionSet`/правил системи; M11 додати `no-restricted-imports` для `components/battle/dev/**` і `lib/hooks/battle/dev/**` поза `app/dev`; M12 слабкі тести: `scene-slices` не перевіряє нові data/error/variables мутації, `hp-label` пінить лише prefix (потрібна таблична перевірка 7 ролей для d20/wfrp).
- Q4.3: функції >120 рядків, що лишились: `MyTurnControls` (~150, JSX dock/портали), `useMyTurn` (~156, 6 useState + 3 ефекти), `ConditionsDialogBody` (~214, майже суто JSX), `useBattleMapScene` (~126). `ActiveBattleBanner`↔`BattleRow` ділять лише `deleteBattleAction` (тести мокають `useDeleteBattleCard`/`useResetBattleCard` через барель, тож об'єднаний хук не введено). `my-turn-controls.test` мокає тепер глибокі модулі хуків замість барелю. `ratchets/system-surface-exempt.json`: 5 згадок переїхали з `MyTurnControls` у `MyTurnDialogs`(2)/`useMyTurn`(3). Виправлено `masked`→`marked` у 2 тестах (залишок Q4.2).

- Q4.5: `wing` у `might.ts` (промені світла) і `phoenix.ts` (пір'я через `feather`) мають різну геометрію, не дублі; лишено. `leaf` (entangle/rebirth) → `drawLeaf` у `runtime/shapes/organic.ts`; `shapes.ts` (520 р.) розбито на `shapes/{basic,organic,chains,weapons}.ts` + `index.ts`.
- Q4.5: `DemoBattleSandbox` ніде не змонтований — видалено разом з тестом у фікс-хвилі. `app/dev/*` гейтяться `NODE_ENV === 'production'` → `notFound()`; статичних імпортів dev з прод-компонентів немає.
- Q4.2: `mazeWakeRound`/`mazeEvent` (persisted-поля учасника/лога) лишились у ratchet-baseline (10 згадок у 6 файлах `lib/utils/battle`): перейменування потребує міграції даних. `dev/*` виключено зі сканування ratchet. `battle-map.css` містить `.maze-*` класи (не TS, поза ratchet). `ModeView.maskedIds` перейменовано в `markedIds`; `map.maze` у fog тепер `hasMapMode(map)` (еквівалентно, поки режим один).
- Q4.1: виняток eslint `!@/lib/hooks/battle/dev` відкриває всю папку dev (gitignore-семантика не дозволяє виняток для одного файлу).

## Q5. d20 + модулі (M–L) — `refactor/q5-d20`

- [x] **Q5.1 Публічна поверхня d20** (1901ae930; 0 порушень, без baseline; `declare module` перенацілено на public — перевірено tsc; тести аддонів теж на public) (§3 п.6): `systems/d20/rules/public.ts`; ESLint-правило «аддон → d20 лише через `public`» з baseline (14–15 імпортів → 0).
- [x] **Q5.2 balance без чужого ext** (98b25aaa9; `SystemServer.heroProgress` + `composeServer` подає `progress` у `balance.heroPower`) (§3 п.5, `systems/d20/server/balance.ts:14-19`): skilltrees віддає `powerParts` через контракт модуля; d20 не дублює форму.
- [x] **Q5.3** (b01dce2eb A, 8548ba1be B, 1fd349c1f pins, 1425cd2d3 C; A: heldDie-хук `combat.heldDie`, weapon-mastery лише d20; B: `participant.damageModel` тег + `isFiveE` єдиний предикат; C: lair/retaliation на `registerD20Ext` зі збереженим JSON, morale лишився на `D20_SCENE.extend` — це стан сцени, не учасника) `lib/utils/battle/{d20-rider,weapon-mastery}` → `systems/d20/rules/` (ядро викликає через слот); `damageModel === '5e'` (3 місця §3 п.7) → предикат/hook системи; один механізм стану модуля (`registerD20Ext` vs `D20_STATE.extend` — обрати перший, мігрувати другий).
- [x] **Q5.4 God-форми** (0b2b0a9d6 runCoreAction, b24df3593 useSkillTreeEditor, 700a6fa52 BackgroundForm, 8bde04754 ClassBasicsTab + GroupAccordion + ConditionsSection; `GroupAccordion` лежить у `components/common/entity/` поруч із `GroupAccordionItem`, пропси меню/діалогу збирає чиста `lib/utils/spells/group-rename.ts`; категорії ConditionsSection виводяться з `MODULE_CONTENT_TABLES` за ключами usage — поведінка data-driven збережена, показ лишився залежним від наявності даних, не від композиції): `BackgroundForm` (238), `ClassBasicsTab`, `useSkillTreeEditor` (267), `runCoreAction` (218); `SpellGroupAccordion`↔`SkillGroupAccordion` → `components/common/GroupAccordion`; `ConditionsSection.tsx:23` без хардкоду `artifactSets`.
- [x] **Q5.5** (c4e6f5cd0; unitstacks лишено з TODO-контрактом, лічильник `legacyBattleData` у active-battles-report) `systems/unitstacks` — рішення власника: видалити порожню оболонку або лишити з TODO-контрактом (питання в кінці); legacy-fallback `systems/lair/rules/state.ts:31-47`, `split-participant.ts:161` — додати умову видалення (лічильник на проді = 0 → видалити в Q7).

### Заміри Q5

Функції >120 у зоні (`systems/d20`, `skilltrees`, `artifactsets`, `opportunity`): 25 → 20 (+ `grapple.ts` 569 рядків, файл >500). Розбито: `runCoreAction` 218 → 61, `useSkillTreeEditor` 267 → 115, `BackgroundForm` 238 → 105, `ClassBasicsTab` 227 → 67, `ConditionsSection` 164 → 55; `GroupAccordion` спільний у `components/common/entity/`.

LOC зони src/тести: 25005/35378 = 1.415 → 25633/37736 = 1.472 (розбиття додало імпорти/сигнатури, перекрито юніт-тестами розбитих модулів).

Ratchet: system-surface код 202/949 без змін (тимчасовий ріст +10 у `scripts/db` від лічильника `legacyLair` знято в фікс-хвилі нейтральним `legacyBattleData`), schema 3, messages 158; імпорти аддон → d20 повз `rules/public`: 15 → 0; жоден ratchet не виріс.

Ворота (після rebase на main `a0f524cb8`): tsc 0, cycles 0, lint чистий, повний прогін 24541 тест зелений (+ виправлено cyrillic-коментар `c08d77204`). Фінальне ревʼю Opus 0C/2I/9M виправлено (`aebc79414`), simplify `c8f853e18`.

Live-run 2026-12-01 (prodcopy, DM): PASS, 0 FAIL. Не перевірено: тайл off-hand, тригер opportunity, діалог usage умов (нема кастомних умов). Тестова wfrp-кампанія створена й видалена. Звіт `.superpowers/sdd/2026-11-28-audit-fixes/live-run.md` (локальний).

### Рішення Q5

- R1: без ревʼю по задачах, одне фінальне Opus-ревʼю на весь diff.
- R2: Q5.3 лишає `registerD20Ext` і мігрує `D20_STATE.extend`-користувачів лише за незмінного збереженого JSON; мораль не мігрована (стан сцени).
- R3: `systems/unitstacks` лишено з TODO-контрактом (типова відповідь на питання власнику 1).
- R4: Q5.4 охоплює лише названі форми; решта функцій >120 — хвости.
- R5: виконавці E1 = Q5.1+Q5.2+Q5.5, E2 = Q5.3, E3 = Q5.4, послідовно.
- R6: ріст surface +10 через лічильник `legacyLair` спершу прийнято, потім замінено фіксом I2 (нейтральний лічильник, surface назад 202/949).
- R7: правки тестів Q2 не конфлікт — база уже містить Q2.

### Хвости Q5

- Q5.4: `usageCategories` показує artifactSets за наявністю даних у usage (як і раніше), не за `contentKinds` композиції; суворе гейтування композицією змінило б показ при застарілих даних.
- Q5.4: `systems/d20/rules/actions/grapple.ts` 569 рядків (>500). Решта функцій >120 у зоні (20): EditorTable 199, ProgressionPanel 198, ClassFeaturesEditor 189, ArtifactSetForm 187, ClassForm 176, ClassProgressionMap 174, SkillTreeEditor 171, SkillsList 154, CritChoiceForm 152, resolveOpportunityAttacks 147, SubclassesEditor 139, CharacterCombatParams 139, applyCondition5e 138, ClassColumnsEditor 135, SkillCreateForm 135, StatsTab 134, useSkillTreeTransfer 131, resolveD20Attack 126, OfferList 126, SlotPicker 125.

- Q5.3: `registerD20Ext` без перевірки колізії ключів (повторна реєстрація тим самим ключем мовчки перезаписує; throw ламає повторний імпорт модулів у тестах) і дубль `flag` у `systems/{offhand,inspiration}/rules/ext-codec.ts` лишилися; спільний `flag` потребує розширення `public.ts`.
- Q5.3: `d20State(p)` тепер містить `lair`/`retaliation` і ключі вимкнених модулів (як уже було з offhand/inspiration/deathsaves); невалідний `ext.lair`/`ext.retaliation` відкидається при наступному d20-записі (раніше зберігався як є).
- Q5.3: `isMonster5e(unit)` (`lib/utils/units/monster.ts`) та `unit.cr` у `from-unit.ts` — 5e-терміни в ядрі, у Q7; тег `damageModel` для юніта не-d20 бази з `cr` більше не ставиться.
- Q5 final review M1: у не-d20 базах `mark` з `amount` більше не дає утримуваний кубик/ридер (раніше `buff d20Rider` + пропозиція ридера в `createCritGate`); `lib/utils/abilities/registry/effects/state/marks.ts:32-65`, `lib/utils/battle/crit-choice/gate.ts:34`.
- Q5 final review M6: `eslint.config.mjs` тримає список d20-пресетів літералом (`D20_PRESETS`); новий пресет треба додати вручну. (Q7: `D20_PRESETS` генерується з meta.)
- [x] **Q7:** `HeroProgress` (`lib/server/systems/types.ts:99-108`) містить лексику skill-tree (`levels`, `magicMainSkillIds`) — замінити непрозорим «power parts» у `getCharacterStats`. (Q7: `HeroProgress` через `declare module` d20)
- [ ] **Q7:** видалити `legacyLair` fallback (`systems/lair/rules/state.ts`) коли `active-battles-report` не показує `lair` у `легасі battleData` на проді. (Q7: лічильники `legacyShapes` додано; видалення — після нуля на проді)
- [ ] **Q7:** `resistSpentOf` (`systems/lair`) досі читає `battleData.lair.resistSpent`, коли `ext.lair` існує, а `legendary.resistSpent` не заданий; лічильник `легасі battleData` такі рядки не враховує — перевірити перед видаленням fallback.
- [ ] **Q7:** видалити legacy moraleCap у `lib/utils/battle/store/split-participant.ts:161` коли `легасі moraleCap 0` на проді. (Q7: стелю перенесено в `ext.morale.cap`, читання лишається у `moraleCapOf`)
- [x] **Q7:** перенести гейт стеків із ядра в `systems/unitstacks` (TODO-контракт у `index.ts`). (Q7 4.7: гейта стеків у ядрі нема, `scale-units` діє в усіх композиціях; знахідки записано, без переносу)
- Тести `systems/wfrp/__tests__/**` імпортують `@/systems/d20/**` (ESLint ігнорує тести) — розв'язати у Q7 разом із фікстурами. (Q7: momentum-тести перенесено в cross-system, `e45bae69c`.)

Приймання: `pnpm exec tsx scripts/shared/system-ratchet.ts` surface знижується; `system-contract` і `d6pool` тести зелені; live-run d20-бою з модулями (offhand, opportunity, morale, skilltrees).

## Q6. Server/API + решта UI (M–L) — `refactor/q6-server-ui`

- [x] **Q6.1 Prisma з `app/api` handler-файлів** (f5bf260e9) (§3 п.20, 11 файлів: `characters/draft/create-draft.ts`, `ai/ai-handlers.ts`, `pusher/auth/channel-access.ts`, …) → `lib/server/<domain>`; ratchet `route-no-prisma` розширити на весь `app/api/**`.
- [x] **Q6.2** `ai-handlers.ts` (492, 9 хендлерів, inline Zod) → підфайли + схеми в `lib/schemas`; `campaigns/action-service.ts` (688) → members/settings/template + спільний каркас операцій для трьох `action-service.ts`; `assistant/proposals.ts` (662), `characters/operations/patch.ts` (618) → підфайли. — 29869dde8
- [x] **Q6.3** `app/campaigns/page.tsx` (394, 4 запити, `P1001`) → `lib/server/campaigns/list-for-user.ts`; `[id]/page.tsx` (398) аналогічно. — f5bf260e9
- [x] **Q6.4 UI**: `ProfileEditor` (472-рядкова функція) → секції + `useProfileEditor`; `GoalList` (253, правило прав → `lib/utils`); `components/common/FormDialog` + `useDraftState` і перевести ≥10 з 36 `*Dialog.tsx` (решта — хвіст із переліком); `useCompendiumImport`↔`useContentImport` спільне ядро. — bff44dc98 + 4cf4bbe7a
- [x] **Q6.5** raw-controls правило бачить `<label>` (93 у 49 файлах) — baseline, лише зменшується. Baseline: 91 файл у `ratchets/raw-controls-exempt.json`. — 4cf4bbe7a; фікси ревʼю 787c1ad6b

Приймання: ratchet на `app/api` з 0 винятків; live-run: профіль, список кампаній, імпорт компендіуму, AI-чат (якщо є ключ).

## Хвости Q6

`components/common/FormDialog` (надбудова над `ResponsiveDialog`: форма + футер скасувати/надіслати) і `useDraftState` (`lib/hooks/common`) готові. Переведено 13 діалогів: NameOnlyCreate, NewDeck, AddYoutubeTrack, CreateMap, CreateScenarioPage, AddToken, UnitGroup, SpellGroup, SaveAsTemplate, MazeReshuffle, ChangeHp, SessionForm, NewWorldMap. Решта `*Dialog.tsx` не переведено:

- Проста форма, можна наступними (form): CreateSpellGroupDialog (кнопки всередині форми, без footer), CreateRaceDialog, CreateMainSkillDialog, CreateFeatDialog, CreateBackgroundDialog, CreateClassDialog (обгортки над спільною формою), EditTrackDialog, ItemDialog, MoneyDialog, PagePropertiesDialog, GenerateSlideDialog, MazeGenerateDialog, AddParticipantDialog, ResourcesDialog, ConditionsDialog, SystemConditionsDialog.
- Wizard/складний: ClassLevelUpDialog, ChoicesDialog, CritChoiceDialog, RiderChoiceDialog, SpellCastDialog, CoreActionsDialog, CounterWindowDialog, ReactionWindowDialog, ImportDialog, ContentCopyDialog, SourceSyncDialog, SlideDialog, SoundSlotDialog, SoundEditDialog, RecordDialog, LinkDialog, CampaignSettingsDialog, JoinCampaignDialog, WorldTravelDialog.
- Confirm/вибір/інфо (без форми): CompleteBattleDialog, AwaitingDmDialog, UndoableResultDialog, LayerDeleteDialog, LegendaryActionDialog, MazeIllusionDialog, DmCasterPickerDialog, InitiativeOrderDialog, GearDialog, BattlePickerDialog, SlidePickerDialog, MarkerPickerDialog, MapCatalogDialog, TransferArtifactDialog, GrantArtifactDialog, ExperienceDialog, RestDialog, SheetRollDialog, FateReactionDialog, ChannelDialog, GrantCorruptionDialog, ConditionUsageDialog, SectionTrackDialog, AcquaintanceDialog, VersionsDialog, RenameGroupDialog.
- Інфо/перегляд: PortraitDialog, ImageZoomDialog, AbbreviationsInfoDialog, WhatsNewDialog.
- M5: `useCompendiumImport` досі ~298 рядків, стан — comma-joined `useState`; не зведено до одного reducer.
- M6: `FormDialog` лежить у `components/common`, а `NameOnlyCreateDialog` — у `components/common/dialogs`; визначитись з розташуванням.
- M3 (існуючий, не з Q6): DTO чернетки будується поза транзакцією.
- Існуючий: невикористаний `isDM` у `patch/write.ts` `patchCore`.
- `useImportCore` тонкий (abort + invalidate), бо потоки імпорту різні (compendium vs content) — далі зводити немає чого без зміни поведінки.
- `<label>` baseline (91 файл) конвертується в `Label`/`LabeledInput`/`FormField` поступово; сирий `Label` має HUD-стилі (`hud-sc`, `mb-1.5`, `text-lg`), тож заміна не механічна — спершу потрібен plain-варіант `Label`.


Live-run 2026-12-02 (prodcopy, `next start`): кампанії/дашборд, профіль героя (редагування), цілі, діалоги (нова мапа, YouTube-трек, сторінка сценарію), бій + `POST /api/pusher/auth` 200 — PASS. Не перевірено: прев'ю компендіуму (503, локально немає `COMPENDIUM_PREVIEW_SECRET`), AI-чат (немає ключа на сервері), чернетка персонажа гравцем (у тестового гравця вже є персонаж), завантаження аватара.
- Бій «Лабіринт» (`cmw3su6pw…` у prodcopy) без `rules.system` → 500 `rules.validation.unknownSystem`; дані без бекфілу Ч13, не від Q6 — перевірити на проді й добекфілити/видалити.


## Q7. Словник систем із ядра (L) — спочатку spec (Opus), після Q2 і Q5

- [x] **Q7** виконано на `refactor/q7-system-vocab` (не змерджено; live-run і мердж — за «так»); виняток: задача 4.4 (`hpTerm` → `hpLabel`) відкладена до мерджу Q4.

Spec: `docs/superpowers/specs/2026-12-01-q7-system-vocab.md`, план: `docs/superpowers/plans/2026-12-01-q7-system-vocab.md` (5 частин, рішення власника — типові, без DDL-міграцій). Вихідний перелік:
- Fortune/Fate/Sin у `types/characters.ts:412-506`, `lib/schemas/out-of-combat.ts`, `roll-handler.ts` → нейтральні `pools`/слот системи; `resources/edit.ts:21-37` → хук `SystemServer`.
- 49 кодів помилок wfrp (`api-errors.ts`) і log-типи (`character-log.ts:15-21`) → `meta.vocab` системи; сканер отримує `vocabTokens` бази.
- `prisma/schema/systems/{wfrp,d20,skilltrees}.prisma` (Career, Background, Skill, MainSkill) + `prisma migrate diff` = порожній; `CONTENT_KINDS` з meta.
- Барелі `lib/utils/battle/kit`, `lib/server/systems/kit` з baseline 399 шляхів.
- `combatStats.morale/moraleCap` → `ext.morale` (міграція snapshot, бекфіл, expand-only).
- `hpTerm`/`result.kind === 'percentile'` як приховані розрізнювачі; шов магії з термінів wfrp (`percentile-input.ts:32-35`, `spell/cast/index.ts` після Q1).

## Хвости поза планом

Безпека, покриття тестами, MCP, продуктивність — не міряні цим аудитом. CI — відкладено власником. Повторний міні-аудит (S7-метрики + F1-межа) після Q0–Q6.

## Питання власнику

1. `systems/unitstacks` (порожній аддон): видалити чи лишити? (Q5.5, за замовчуванням — лишити, додати TODO-контракт.)
2. Q4.4: ділити `BattleSceneContext` лише за виміром — ок?

---

## Промпт для виконавця (одна смуга на сесію)

```
Виконай смугу Q<N> з плану docs/superpowers/plans/2026-11-28-audit-fixes.md
(у worktree ../dnd-tracker-audit, гілка refactor/audit-2026-11-28 — план і звіт аудиту лежать там;
якщо гілку вже змерджено в main — бери з main).

Модель сесії: Sonnet (оркеструє); розмова з власником українською.

1. Підготовка: перевір `git -C ../dnd-tracker-audit log -1` і що Q0 змерджено в main (для Q1–Q6);
   створи worktree `git worktree add -b refactor/q<N>-<slug> ../dnd-tracker-q<N> main`,
   `pnpm install --frozen-lockfile`. Головну теку не чіпай, сторонні файли в ній не видаляй.
2. Прочитай: розділ «Загальні правила» і свою смугу в плані; відповідні §3-пункти звіту
   docs/superpowers/research/2026-11-28-code-audit.md і зріз(и) в research/2026-11-28-audit-slices/
   (Q1→F2, Q2→S3, Q3→S2, Q4→S1, Q5→S4+F1, Q6→S5+S6, Q0→F1+S7).
   Перед зміною підсистеми — відповідний docs/architecture/*.md.
3. Виконання: superpowers:subagent-driven-development, виконавці — Sonnet, 2–3 сусідні задачі
   на одного виконавця. Виконавці пишуть/переносять тести, але НЕ запускають повний набір;
   дозволено pnpm test:related на свої файли та eslint --fix на торкані файли.
   Поведінку не змінювати; знайдені баги — у «Хвости» смуги, не лагодити мовчки.
   Кожна задача — свій коміт з [x] і хешем у плані.
4. Кінець смуги: pnpm exec tsc --noEmit, pnpm cycles, pnpm lint:dirs --changed main,
   один повний pnpm test:run; потім одне фінальне ревʼю Opus-субагентом
   (superpowers:requesting-code-review) на весь diff смуги, виправити Critical/Important;
   /simplify одним агентом, якщо diff не механічний перенос.
5. Live-run: Sonnet-субагент, next build && next start (не next dev), сценарії з розділу
   «Приймання» смуги; результат — таблиця сценарій/ок/проблема. Якщо не вдалось — так і скажи.
6. Оновити торкані docs/architecture/*.md і docs/STATUS.md (рядок про смугу), заміряти
   до/після: розміри файлів і функцій зони, лічильники ratchet-ів.
7. Мердж у main і push — тільки після «так» власника; мерджити в тимчасовому worktree від main
   (головна тека може бути на іншій гілці). Після мерджу — видалити worktree смуги.
8. Якщо контекст сесії >150k — зупинись, онови план (статуси) і дай промпт для продовження.
```
