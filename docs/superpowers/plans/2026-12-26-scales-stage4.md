# Шкали (етап 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ створює шкалу з межами, порогами й відновленням; механіки та вміння її змінюють і читають; мораль працює як готова шкала без власного модуля.

**Architecture:** секція правил ядра `tracks`; число живе в `battleData.tracks`, між боями в `resources.tracks`. Аури й тимчасові зміни йдуть через `modifyStat` зі `stat: 'track'`, пороги стають пасивними здібностями з джерелом `track`. Старі назви моралі перекладаються під час читання.

**Spec:** [2026-12-26-scales-stage4-design.md](../specs/2026-12-26-scales-stage4-design.md). Код звірено на `dbc287d8b0`: перед задачею звір файл.

## Global Constraints

- Старт після 1б: потрібні каталог (задача 10), читач розпочатих боїв (12) і екран (14) з [плану етапу 1](2026-12-26-campaign-mechanics-stage1.md). Задача 9 іде окремим кроком після воріт: власник видалення схвалив 26.12, якщо таблицю відмінностей підтверджено.
- Ядро не називає систем і модулів. Старі назви до задачі 9 лежать у `systems/morale/meta.ts`.
- Міграцій немає. Кампанія без `tracks` поводиться точно як раніше.
- До задачі 9 кампанія з активним модулем **не засівається** і не отримує запису в `seeded`.
- Компоненти не імпортують `@/lib/api/*`. Тексти в `messages/{uk,en}` одним комітом. Коментарі мінімальні, англійською.
- Виконавець запускає лише свої 1–3 тестові файли. `tsc`, ratchets, повний прогін і браузер робить координатор, по одному. Без push.

## Review Focus

1. **Зациклення:** прапорець шкали з умовою за тією самою або іншою шкалою, X → Y → X (задача 2).
2. **Немає шкали:** `not trackAtLeast 0` не відкриває кидка тому, хто її не має (задача 2).
3. **Число ворога** потрапило гравцеві через учасника, журнал, вікно кидка чи аркуш (задачі 4, 6).
4. **Подвійний запис** після відкату й повторного завершення бою (задача 5).
5. **Засів до воріт** записав `enabled: false` і мораль зникла після видалення модуля (задачі 7, 9).
6. **Стара назва пройшла повз переклад** в одному з місць читання (задача 7).
7. **Ціна формул:** бій без шкал не став повільнішим (задача 2).
8. **Застаріла аура:** перевірка на початку ходу прочитала число до переміщення, що сталося в тій самій дії «Завершити хід» (задача 3).

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/rules/tracks/{schema,starters,conflicts}.ts` | схема, порятунок списку, заготовки, попередження |
| `lib/utils/rules/tracks/ready/{catalog,upgrade-names}.ts` | готова `courage`, переклад старих назв |
| `lib/utils/abilities/engine/core/tracks/{state,value}.ts` | читання й запис числа, `trackValue` |
| `lib/utils/abilities/registry/effects/change-track.ts` | ефект |
| `lib/utils/abilities/build/tracks.ts` | шкали й пороги учасника |
| `lib/utils/battle/checks/settled.ts` | відкладена подія `checkResolved` |
| `lib/utils/characters/resources/tracks.ts` | між боями, відновлення |
| `components/rules/tracks/*`, `components/battle/tracks/*`, `components/character-profile/combat/TrackRows.tsx` | екрани |

---

### Task 1: Контракти (один виконавець, до розгалуження)

**Files:** Create `lib/utils/rules/tracks/schema.ts`; Modify `lib/utils/rules/{section-shapes,core-sections,defaults}.ts`, `lib/utils/abilities/schema/{kinds,conditions,triggers}.ts`, `schema/effects/{modifier,effects,action}.ts`, `schema/flags/`, `types/{abilities,battle}.ts`, `types/characters/state.ts`, `messages/{uk,en}`

```ts
export const TRACK_ID_RE = /^[a-z][a-z0-9_]{0,23}$/;
export const MAX_TRACKS = 8;
export const TrackSchema; export type Track;            // поля зі специфікації, п. 1
export function salvageTracks(raw: unknown): Track[] | undefined;
interface TrackState { value: number; min: number; max: number }
// battleData.tracks?: Record<string, TrackState>; CharacterResources.tracks?: Record<string, number>
// CoreAbilitySourceType += 'track'
// ефекти: changeTrack { track, op, amount, target? }; modifyStat.track обов'язковий лише для stat 'track'
// прапорці: trackFloor { track, value }, trackIgnore { track }, trackChance { track, percent }
// умови: trackAtLeast { who, track, value }, freeTurn; тригер: checkResolved { track, result, whose }
// check.track?, forcedAction.spendReaction?
```

- [ ] Рядки реєстру з `apply`, що нічого не робить; у `field-rules` `battleData.tracks` як `projected`, `settledChecks` як `hidden`.
- [ ] Тести схеми: дефіс в id, `min ≥ max`, дев'ята шкала, поріг із `maxHp`, поріг, що змінює власну шкалу, `stat: 'track'` без `track` → відхилено; `[добра, зіпсована, добра]` → дві; золоті знімки правил отримують лише порожню секцію.
- [ ] Commit `feat(rules): contracts of the scales`

### Task 2: Значення, умови, змінні — смуга А

**Files:** Create `engine/core/tracks/{state,value}.ts`; Modify `engine/core/{collect-modifiers,modifier-entry}.ts`, `engine/core/formula/{flat,variables}.ts`, `registry/conditions.ts`

```ts
export const trackStateOf = (p, id): TrackState | undefined;
export const withTrack = (p, id, value: number): BattleParticipant;       // обрізає; без шкали повертає p
export function trackValue(p, id, all?, opts?: { own?: true }): { value: number; ignored: boolean };
export const trackChance = (p, id, all?): number;
```

- `own: true` = число з тимчасовими змінами, але без прапорців. З ним рахуються умови й формули, доки збираються прапорці шкал: позначка в `ModifierContext`, не глобальний стан.
- Тимчасові зміни читаються точно як `ownTimedMoraleFlat`: `liveActiveEffects`, лише числа (формула застигла при накладанні), пригнічені ефекти теж рахуються.
- `formulaContext` додає `track_*` лише для імен, що є в тексті формули. Невідома шкала = 0, а не відхилена формула.
- `matchesQuery` для `stat: 'track'` звіряє `track`.
- `collectModifiers` для запечених характеристик пропускає пасивні, як зараз, крім джерела `track` (швидкість у порогах).

- [ ] Тести: усі рядки `effective-morale.test.ts` на шкалі; прапорець від союзника в умові й у формулі; X → Y → X завершується; без шкали 0 і `not` хибний; підлога вища за `max`; формула без `track_` не викликає збирач (шпигун).
- [ ] Commit `feat(abilities): one reader of a scale for conditions and formulas`

### Task 3: Ефекти, аури, перевірки — смуга А, після 2

**Files:** Create `registry/effects/change-track.ts`, `battle/checks/settled.ts`; Modify `build/bake.ts`, `registry/effects/{static,forced,check}.ts`, `battle/turn/{advance-turn,start/mechanic-turn,start/first-turn}.ts`

```ts
export const pushSettled = (p, e: SettledCheck): BattleParticipant;       // battleData.settledChecks
export function fireSettledChecks(ps, ctx): { participants; messages };   // порожній список = ті самі посилання
export function freshAuras(ps, map): BattleParticipant[];                 // mechanic-turn.ts: розставити тих, хто без місця, і syncMapAuras
```

- `bakeOne` і ключ групи в `applyBakedAuras` розрізняють `track`; обрізання на кожному кроці, як у `bakeCapped`. `fear` шкали заступає `fearBlock`.
- `fireSettledChecks` викликається в `advanceFrom` там само, де `beforeAdvance`, до кінця ходу. Результат «невдача» лише за непорожньої гілки `failure`.
- `runTurnStartAbilities`: спершу вміння всіх, потім `freshAuras`, потім механіки того, хто ходить. Учасника після `freshAuras` читати наново: умова, бонус і поріг не беруть копію, зняту до синхронізації.
- `fireFirstTurnMechanics` теж кличе `freshAuras`: на старті бою синхронізації ще не було. Без карти або без механік `turnStart` у того, хто ходить, `freshAuras` не викликається, тож решта боїв не змінюється.
- `syncMapAuras` ідемпотентна: повторний виклик у `withPlacement` нічого не додає.
- `freeTurn` читає `losesTurn` і ту саму перевірку «ходить сам», що `check-pause.ts`; функцію винести, не копіювати.

- [ ] Тести аури (рішення 2), кожен перевіряє і **чи є** кидок, і **бонус** у ньому: герой сам зайшов в ауру +1 → на його наступному ході кидок із +1; вийшов → кидка немає; носій аури підійшов до героя; берсерк-носій зайшов у межі аури в тій самій дії «Завершити хід», після якої ходить герой; відштовхнули з аури на `turnStart`; носій загинув від шкоди початку ходу; перший хід бою поруч із носієм; підкріплення з аурою на початку раунду. Зайшов посеред свого ходу → до кінця ходу кидка немає.
- [ ] Тести: `add/subtract/set`, кубики, межі; страх блокує лише від'ємне; дві однакові аури = одна; аура союзника, що стоїть далі в черзі, встигає до перевірки; подія наприкінці ходу, раз; паралізований і берсерк не кидають; `spendReaction` діє до власного наступного ходу.
- [ ] Commit `feat(battle): scales change, checks report at the end of the turn`

### Task 4: Збірка учасника й приховування — смуга Б

**Files:** Create `build/tracks.ts`; Modify `from-character/{index,resources}.ts`, `participant/sources/from-unit.ts`, `rules/systems/columns/stored-columns.ts`, `battle/view/redaction/*`

```ts
export function trackAbilities(rules, who: 'heroes' | 'units'): ResolvedAbility[];   // пороги
export function withTracks(p, row, rules, who): BattleParticipant;                   // до bakePassives
```

- Старт: `resources.tracks` (для `always`) → `ext.tracks[id]` → `start`.
- `redactTracks`: `all` усім; `allies` своїм; `dm` нікому з гравців. Рядки `changeTrack` і перевірок у `CORE_SECRETS`.
- `refreshFromSource` живе число не чіпає; підказка складності отримує правила без `tracks`.

- [ ] Тести: `appliesTo` × герой/істота; пріоритет трьох джерел; поріг дає −2 до атаки й швидкості і зникає, коли число впало; кожен `visibleTo` × власник, інший гравець, ворог, ДМ.
- [ ] Commit `feat(battle): participants carry their scales`

### Task 5: Між боями — смуга Б, після 4

**Files:** Create `characters/resources/tracks.ts`; Modify `resources/{schema,battle}.ts`, `battles/store/{persist-resources,revert-settlement}.ts`, `characters/core/{rest-handler,resources-handler}.ts`, `campaigns/game-clock.ts`, `schemas/characters/out-of-combat.ts`

```ts
export function recoverTracks(r: CharacterResources, rules, on: RecoveryEvent, times?: number): CharacterResources;
export function tracksAfterBattle(r, p, rules): CharacterResources;
export const daysCrossed = (before: number, after: number): number;       // 0..30
```

- Запис не залежить від `persistResources`: рання відмова в `persistCharacterResources` і 409 в `editResourcesFor` враховують шкали.
- День: `tickGameClock` і годинник відпочинку; один `UPDATE` на групу, героїв в активному бою пропускаємо. Без шкали з `day` запиту немає.
- `resourcesEditSchema.tracks`: лише ДМ, і для власного героя гравця теж (рішення 3); запис у журнал героя.

- [ ] Тести: бій → аркуш → наступний бій; відкат завершення повертає число; повторне завершення не подвоює; `persistResources: false` пише лише шкали; 3 дні за раз = 3 кроки; гравець отримує 403; `readResources` зберігає −5.
- [ ] Commit `feat(characters): scales live between battles`

### Task 6: Екрани — смуга В

**Files:** Create `components/rules/tracks/{TrackList,TrackEditor,ThresholdEditor,TrackPreview}.tsx`, `components/battle/tracks/{TrackBadges,TrackDetails}.tsx`, `character-profile/combat/TrackRows.tsx`, `lib/hooks/campaigns/useTracks.ts`; Modify `sections/CustomMechanicsSection.tsx`, `rest/ResourcesDialog.tsx`, `CheckRollDialog.tsx`, `lib/utils/battle/fx/system-dice.ts`, форми героя й істоти, редактор умінь (вибір шкали)

- Вкладка «Шкали» в розділі «Механіки». Заготовки: втома, психіка, хвороба, порожня.
- `CheckRollDialog`: щасливі грані (`faceWins(check, face)`) лише для одного кубика; 3D-кубик і картка результату для кожної перевірки з `extraTurn` або `halt`. Гравцеві без порога грані не підсвічуються.
- `ResourcesDialog` показує гравцеві шкали лише для читання.
- Редактор пропонує лише шкали кампанії; невідома показана як «Шкалу видалено».

- [ ] Тести: створити з заготовки, змінити поріг, вимкнути; конфлікт не блокує збереження; позначка при 0 і не 0; рядок аркуша; d10 +2 ≥ 11 підсвічує 9 і 10, 2d6 нічого; 390 px без горизонтального прокручування.
- [ ] Commit `feat(rules): the scales builder, badges and sheet rows`

### Task 7: Готова мораль і переклад назв — після 3 і 4

**Files:** Create `rules/tracks/ready/{catalog,upgrade-names}.ts`; Modify `rules/mechanics/ready/{catalog,seed}.ts`, `systems/morale/meta.ts`, читач знімка з 1б

```ts
interface LegacyTrackNames { stat: string; change: string; variable: string; trigger: string;
    flags: Record<string, 'trackFloor' | 'trackIgnore' | 'trackChance'>; storedPath: readonly string[] }
export function upgradeTrackNames<T>(node: T, names: LegacyTrackNames, track: string): T;  // без змін = те саме посилання
export function upgradeBattleTracks(p, scene, rules): { participant; scene };              // ідемпотентна
```

- Місця перекладу: `parseAbilities`, читання ефектів заклять, `resolvedAbilities` і `activeEffects` знімка, шаблони, імпорт компендіуму, вхід API від старих вкладок. Кожне має тест; список звірити пошуком `AbilitySchema` і `EffectSchema`.
- До задачі 9 переклад і засів викликають лише тести. `noNegativeMorale` → `trackFloor 0`; у формулі замінюється ціле слово.
- Кинута перевірка зі сцени: `extra` → `hasExtraTurn`, `skip` → `halt` + `spendReaction`, подія → `settledChecks`.

- [ ] Тести: усі файли `data/templates/heroes-homm/*.json` перекладаються без залишку старих назв і проходять схему; повторний переклад нічого не міняє; знімок `homm5-participants.json` дає ті самі числа; `cap: 2`; `enabled: false`.
- [ ] Commit `feat(rules): the ready courage scale reads the stored morale`

### Task 8: Доказ (ворота) — інтегратор

**Files:** Modify `systems/morale/__tests__/rules/mechanic-parity.test.ts`, `lib/__tests__/custom-mechanics-battle.test.ts`; `docs/architecture/{abilities,battle,rule-systems}.md`

- [ ] Однакові бої: раз із модулем, раз зі шкалою. Порівнюємо HP, порядок ходів, реакції, **кількість кидків** і порядок `rng`.
- [ ] Таблиця: −10…10 × 1…10; кожен прапорець від себе й від союзника, попарно; `moraleChance` 10, 25, 100; аури на старті й «поруч» (зайти, вийти, загинув власник); тимчасова зміна спливла; `changeMorale` від кожного тригера шаблону; імунітет до страху; паралізований, берсерк, політ, додатковий хід; перший хід бою; підкріплення; призвана істота з механіками й об'єкт `hp: null` без них; «Успіх», «Емпатія», «Відплата».
- [ ] 200 випадкових боїв по 5 раундів на героях та істотах `heroes-homm`, фіксовані зерна, нуль відмінностей. Дозволена лише відмінність із рішення 2: число змінилося посеред ходу, до першої дії.
- [ ] 100 зерен із випадковими шкалами × `d20`, `dnd5e`, `homm`, `wfrp`: без винятків.
- [ ] Повний прогін, `tsc`, lint по теках, `pnpm cycles`, `/simplify`, одне рев'ю Opus, запис «що нового» й довідка.
- [ ] Наживо, нова кампанія, ДМ і гравець: «Втома» через два бої й відпочинок; мораль 0, +2, −2; герой зайшов в ауру моралі, наступний хід із новим числом; приховане число ворога; відкат ходу.
- [ ] **Стоп:** показати власнику таблицю відмінностей. Задача 9 починається окремо, після цього показу.

### Task 9: Видалення модуля — окремий крок після воріт

- [ ] Одним комітом: увімкнути засів і переклад, прибрати `morale` з `homm`, додати id до `RETIRED_MODULES`, перенести таблицю старих назв у `ready/catalog.ts`, видалити `systems/morale`.
- [ ] Засів читає **сирий** список модулів і пресет: `composition()` видалені id уже відкидає.
- [ ] Лишаються: тексти `moraleLog.*`, тип дії `morale_skip`, поле `morale` в імпорті, колонка в базі.
- [ ] `lib/server`, `lib/utils/characters`, `units`: `STORED_COLUMN.morale` → шкали. `scripts/sim/*` переходить на шкалу.
- [ ] `pnpm systems:index`, ratchets перегенерувати; порівняльний тест лишається із записаними очікуваннями модуля.
- [ ] Тести: кампанія `homm` і d20 зі списком модулів після оновлення мають мораль; вимкнена лишається вимкненою; `dnd5e` без змін; старий експорт і шаблон проходять.
- [ ] Перед випуском: `scripts/db/active-battles-report.ts` на бойовій базі. Перевидання шаблонів окремо, за «так» власника.

## Порядок і смуги

| Черга | Паралельно | Модель |
|---|---|---|
| 1 | 1 (контракти й тексти) | Sonnet |
| 2 | 2 (А) · 4 (Б) · 6 (В, на заглушках) | Sonnet ×3 |
| 3 | 3 (А) · 5 (Б) · 6 далі | Sonnet ×3 |
| 4 | 7 | Sonnet |
| 5 | 8 | Sonnet, рев'ю Opus |
| **ворота** | таблиця відмінностей власнику | — |
| 6 | 9 | Sonnet |

| Смуга | Файли лише цієї смуги |
|---|---|
| **А** | `lib/utils/abilities/{engine,registry}`, `build/bake.ts`, `battle/{checks,turn}` |
| **Б** | `build/tracks.ts`, `lib/server`, `characters/resources`, `battle/{participant,view}`, `rules/systems/columns` |
| **В** | `components`, `lib/hooks`, `battle/fx` |

- `messages/*`, ratchets, золоті знімки: лише контракти або координатор.
- **Стик із 3б** (`resources/schema.ts`, `battle.ts`, `rest-handler.ts`): першою йде задача 5, 3б вливає її перед своїми змінами.
- **Стик із 5б:** спільних файлів немає. **Стик із 1в, 2а:** вони йдуть після етапу.
- Нова сесія після черги 3 і після воріт.
