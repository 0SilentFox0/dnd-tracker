# Покриття здібностей 10c — мапа: туман, сенсори, погода, подорож світом — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти: лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`) і `pnpm exec eslint --fix <touched>`, без `git stash/reset/checkout/clean`, без повного `test:run`, без рев'ю після кожної задачі. Коміт наприкінці кожної задачі. Робота лише в `../dnd-tracker-p10c` (гілка `feat/ability-coverage-p10c`).

**Goal:** закляття відкривають туман і показують жетони на бойовій мапі, ставлять тимчасову точку огляду (Arcane Eye, Clairvoyance), змінюють погоду, а поза боєм переносять героїв до маркера мапи світу (Teleport, Word of Recall, Plane Shift).

**Architecture:** без міграції. П'ять нових spell-only ефектів у наявній колонці `spells.spellEffects`. Бойові ефекти (`revealFog`, `remoteSensor`, `showTokens`, `setWeather`) застосовує сервер у `executeCast` після `spellTerrainEffects`: вони пишуть `map.sensors` (новий запис у `BattleMapConfig`, поруч із `spellZones`) або `map.weather` через `applyWeather`. `fogView` додає живі сенсори глядача до видимих клітинок і жетонів, тож одна функція обслуговує і серверне редагування (`fogHiddenForPlayers`), і клієнт (`useBattleMapFog`). Сенсори прибираються там само, де зони: за `untilRound` на старті раунду, при завершенні бою та в post-mutation, коли згасла концентрація. Дельта — запис `sensors` у `ClientBattleDelta.scene`, як `spellZones`. Ефект `worldTravel` працює лише поза боєм: `castUtilityFor` перевіряє, що маркер видно кастеру через `readViewerScope` і `visibleMarkerIds`, і переміщує загін наявним `commitTravel` з `kind: 'teleport'`. У бою цей ефект нічого не робить.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-ability-coverage-p10-utility.md` (розділ 10c). Зразок формату: архівний план 10b `docs/archive/superpowers/plans/2026-12-04-ability-coverage-p10b-game-clock.md`.

## Рішення (конкретизація напряму 10c)

| Питання | Рішення | Чому |
|---|---|---|
| Міграція | не потрібна: `map.sensors` живе в JSON карти бою, `world_travel_log.kind` має тип String, ефекти лежать у `spells.spellEffects` | expand-only без DDL |
| Де зберігати сенсор | `BattleMapConfig.sensors?: Record<string, SpellSensor>`, ключ `${castId}#sensor<n>` | зони теж живуть у `map` і мають `untilRound`, `concentrationOf`, дельту записом і очищення в `advance-turn`. `mapState.fog` для цього не годиться: хід туди не пише, а сенсори мусять закінчуватися з раундами |
| `revealFog` | тимчасова точка огляду без маркера: клітинки в радіусі, видимі з центру (`visibleFrom`, стіни й темрява діють як для героя), на `rounds` раундів | у режимі `vision` `fogView` ігнорує `fog.revealed`. Постійні runs змінили б семантику ДМ-туману. Сенсор однаково працює в режимах `reveal` і `vision` |
| `remoteSensor` | точка огляду з маркером «око», яку видно лише власнику й ДМу. Опційно `move: { feet, by: 'action' \| 'bonusAction' }` — нова операція `sensor-move` за зразком `moveZone` | Arcane Eye рухається бонусною дією на 30 фт, Clairvoyance нерухомий |
| `showTokens` | ідентифікатори учасників, що підходять під фільтр, фіксуються при касті (`tokenIds`). Під час читання показуються ті з них, хто в радіусі від центру. Фільтр — `creatureTypes`/`excludeCreatureTypes`/`tags` з `SpellTargetFilterSchema` через наявний `matchesTargetFilter` | `fogView` не знає `rules`; фільтр за тегами системи потребує `rules`, тож його рахує каст. Пізніші призвані істоти не враховуються (хвіст) |
| Прихований (`EffectMarker.HIDDEN`) | сенсори знімають лише туман, приховування й невидимість лишаються | для невидимості є чуття `seeInvisible`; так не зламаємо стелс |
| Прив'язка центру | `at: 'aim' \| 'caster' \| 'target'`: точка шаблону (`resolution.centre`), кастер або перша ціль (центр рухається з учасником). Refine: `aim` вимагає `targeting.kind === 'template'`, `target` — `ally`/`enemy` | Clairvoyance — точка, Cradle-kin — навколо кастера, Scrying-подібні — за ціллю |
| Хто бачить через сенсор | `controlledBy` кастера, що читається під час огляду. Зі `shareAllies` — уся сторона кастера, тому серверне редагування гравців (об'єднання гравців) враховує сенсори всіх гравців. Сенсори ДМ-кастерів гравцям не допомагають | дзеркалить наявну логіку переглядачів у `fogView` |
| Приватність сенсора | `map.sensors` іде всім клієнтам, але малює його лише власник і ДМ. Сервер не вирізає | так само, як `withoutHiddenZones` для прихованих зон (прецедент). Ризик — у «Відкритих питаннях» |
| Тривалість і концентрація | `rounds` — число або формула, обчислюється через `targetingNumber` з межами `zoneRounds`. Якщо закляття концентраційне, сенсор отримує `concentrationOf` з `result.concentration`. `dropDeadSensors` у `withPlacement` прибирає сенсор, коли `ruleSystemOf(rules).magic.sustain.anchorLive` хибний або кастер вибув. `castsOnMap(map)` (ядро) замінює ручний обхід у `systems/d20/.../sustain.ts#mapCarriesCast`, тому маркер концентрації не вважається осиротілим | патерн зон. Без `castsOnMap` концентрацію одразу знімав би `dropOrphaned` (`tracksEffects`) |
| Utility у бою | `castUtility` зберігає `concentration` закляття, якщо воно має бойовий мап-ефект. Мап-ефекти читаються з оригінального визначення в `executeCast` (як `createTerrain`), центр береться з серверного `resolution` | інакше Arcane Eye як utility втратив би концентрацію. Перетин із хвостом 10b про концентраційні записи в бою |
| Погода | `setWeather { weather: WeatherKind \| 'clear' }` → `applyWeather(map, kind \| null)`. Вибір для Control Weather — через наявний `chooseOne` (`setWeather` додається до варіантів `ChooseOneSchema`). Погода не повертається сама (ДМ перемикає вручну) | погода в рушії суто візуальна. `optionIndex` і майстер варіанта вже є |
| Рельєф | нового ефекту немає: `createTerrain` і зони (`ZONE_TERRAIN`, `barrier.who`) уже малюють рельєф із закляття через ту саму логіку, що й `map-terrain` | Control Water і Hallow — це дані (зона), а не новий код |
| Погода й сенсори поза боєм | не діють. Рядок журналу каст пише як зазвичай, на аркуші закляття позначено «діє на бойовій мапі» | поза боєм бойової мапи немає |
| `worldTravel` | `{ kind: 'worldTravel', companions: 0..20 }`. Маркер призначення обирається під час касту (`travel: { markerId, companionIds? }` у тілі `POST .../cast`). Кастер завжди подорожує | шаблони не можуть знати маркери кампанії. Word of Recall і Teleport отримують ціль від гравця |
| Що таке «відомий маркер» | маркер видно кастеру-герою: `readViewerScope(campaignId, [characterId])` + `visibleMarkerIds` на дозволених картах. ДМ бачить усі маркери | єдиний фільтр видимості світу (`world-map.md`) |
| Хто подорожує | кастер і до `companions` активних героїв кампанії. Якщо кастер має позицію, супутники мають бути на тій самій карті світу або ще без позиції. Ніхто не може бути в активному бою | «willing creatures within range» без моделі відстані |
| Як переміщувати | стрибок без сліду: `planArrival` (експортувати з `lib/utils/world/travel.ts`) у координати маркера + `commitTravel({ kind: 'teleport', toMarkerId })`. Туман відкривається лише в точці прибуття. Годинник не рухається | телепорт миттєвий. Новий `TRAVEL_KINDS` `teleport` з бейджем у журналі |
| Native-закляття поза боєм | гравець може кастувати поза боєм `utility` або будь-яке закляття з `worldTravel` (`castableOutOfCombat`). Для native з аркуша виконується лише вартість, тест і подорож | Teleport лишає `teleportSelf` у бою й отримує подорож поза боєм без втрати бойової механіки |
| Порядок запису | маркер, героїв і бій перевіряють до транзакції касту, `commitTravel` іде після неї (у нього своя транзакція). Провал тесту касту → без подорожі | `commitTravel` не приймає `tx`. Вікно між записами прийнятне, як для тіку годинника в 10b (M4) |
| Права | бій: каст за звичайними правилами, `sensor-move` дозволено контролеру кастера на його ході або ДМу. Поза боєм: власник персонажа або ДМ (як у 10a). Гравець може перемістити чужих героїв закляттям, у журналі подорожі записується `byUserId` | правила наявних шляхів |
| Pusher | бій — дельта `sensors`/`map.weather` наявним шляхом. Світ — наявний `publishWorldChanged(campaignId, mapId)` | дельти, без нових подій |

**Не входить:** відкриття мапи світу закляттям (новий тип фігури з радіусом — `root-survey` іде через `askDm`), сліпота кастера на час сенсора (Grim scout/prowler-sight → PARTIAL `SENSOR_SELF_BLIND`), бан на інший план у бою (Plane Shift-атака), карабель і вітер (Grim favouring-gale/stilled-sails → NARRATIVE), окрема кнопка «прибрати сенсор» (знімається з концентрацією або закінченням тривалості).

## Що перевикористовується (пошук «reuse before writing»)

| Потреба | Наявне |
|---|---|
| Видимість туману | `fogView`/`fogViewOf`/`fogHiddenForPlayers` (`lib/utils/battle/fog/`), `visibleFrom`/`visibleFromMany` (`vision/shadowcast.ts`), `centreCell`, `cellsOf`, `isFallen`, `isOffMap`, `hasMapMode` |
| Рантайм-об'єкти на мапі | патерн `spellZones`: `SpellZoneRuntime` (`untilRound`, `concentrationOf`, `move`), `pruneExpiredTerrain` (`advance-turn.ts`, `run-advance-turn-loop.ts`, `post-mutation.ts` при COMPLETED), `uniqueCastId`/`castIdTaken`, `withoutHiddenZones` |
| Рух об'єкта закляттям | `moveZone` (`spell/zone-move.ts`), `zoneMoveMutation`, `movableZonesOf`, `useZoneMoveAim`, `BonusActionPicker`, `applyBonusActionUsed`/`applyMainActionUsed` |
| Каст | `executeCast` (`cast-execute.ts`: `spellTerrainEffects` → `scene.map`), `resolveCastTargets` (`centre`, `cells`), `castUtility`, `targetingNumber` (`targeting/values.ts`), `matchesTargetFilter`, `cellFeetOf`, `feetToCells`, `SPELL_ONLY_KINDS` |
| Погода | `applyWeather` (`map-ops/scene-ops.ts`), `WEATHER_KINDS`, `weatherKindSchema`, `ChooseOneSchema` + `optionInRange` + майстер варіантів |
| Концентрація | `ruleSystemOf(rules).magic.sustain.anchorLive`, `dropOrphaned`, `mapCarriesCast` (d20), `withPlacement` (`pipeline/post-mutation.ts`) |
| Дельта | `diffRecord`/`mapChange` (`pipeline/client-delta.ts`), `withRecord` (`client/apply-delta.ts`), `BATTLE_KEYS` (`map-storage/merge-header.ts`) |
| Світ | `readViewerScope` (`world/view-handlers.ts`), `visibleMarkerIds` (`utils/world/player-view.ts`), `activePlayerHeroes`, `readPositions`, `commitTravel`, `planEnter`/`planArrival`, `publishWorldChanged`, `TRAVEL_KINDS`/`toTravelKind` |
| Каст поза боєм | `castUtilityFor`, `utilityCastSchema`, `assertNotInActiveBattle`, `writeCharacterLog`, `ContentError`, `describe-log.ts`, `defineCharacterOperation` + `characterRoute`, `useUtilityCast`, `useCastTargets`, `UtilityCastButton`, `SelectField`, `characterKeys` |
| Редактор | `spell-only-editors.ts`, `SpellOnlyField`, `describe-spell-only.ts`, редактор фільтра цілей (`lib/utils/spells/editor/target-filter.ts`), зразок `SheetEffectEditor` |
| Метрика | `pnpm content:coverage`, `verdicts.json`, хелпери `utility()`/`sheet()`/`askDm()`/`effects()` у `scripts/srd/overrides/spells-utility.ts` |

## Global Constraints
- Міграцій немає. Якщо виконавець вважає, що без неї не обійтися, він зупиняється й питає контролера.
- Ядро не називає систем і режимів: жодних `=== 'wfrp'`, режим перевіряється лише через `hasMapMode`. Сенсор у режимі мапи (лабіринт) нічого не робить, бо `fogView` обходить туман.
- Бій: зміни лише через `runBattleMutation`. Нова операція = Zod-схема + `<action>-mutation.ts` у `lib/server/battles/mutations/sensor-move/` + чиста функція в `lib/utils/battle/fog/`. Відповідь — дельта. `battle_participants.snapshot` тут не пишеться, зміна витрати дії йде наявним шляхом учасника (`snapshotHash` пише пайплайн).
- `route.ts` тонкий. Помилки — `ContentError`/`BattleRuleError` з ключами `errors.*` або `battleLog.reject.*` в обох `messages/{uk,en}`.
- Компоненти не імпортують `@/lib/api/*`. Ключі запитів — фабрики (`characterKeys.travelDestinations`).
- Кирилиця лише в `messages/uk` і даних шаблонів. Коментарі англійською, мінімальні.
- Відомі гейти 10b: нові маршрути — запис у `lib/server/assistant/__tests__/helpers/coverage.ts`. Нові ключі i18n на сторінках — `lib/i18n/test/route-budgets.ts`/`route-scope-allow.ts` (бюджет піднімати лише до виміру). `lib/utils/spells/model/schema.ts` уже біля ліміту `ratchets/file-size-exempt.json`, тому нові схеми йдуть в окремий файл. `utility-cast-handler.ts` (336 рядків) не росте: подорож виноситься в окремий модуль.

## Review Focus
1. Гравець не бачить жетон за туманом, якщо сенсор належить ДМ-кастеру. Власний сенсор гравця відкриває клітинки з урахуванням стін, і сервер (`fogHiddenForPlayers`) надсилає позиції тих самих жетонів, що їх показує клієнт.
2. Сенсор зникає після `untilRound`, при завершенні бою і коли концентрацію збито. Маркер концентрації не знімається одразу після касту сенсора.
3. `sensor-move`: чужий гравець → 403, не на своєму ході → 403, дія вже витрачена → 422, далі за `move.feet` → 422.
4. Подорож: маркер, якого кастер не бачить (туман, прихований шар, чужа карта) → 422. Супутник в активному бою → 409. Провал тесту касту → без переміщення. Туман відкривається лише в точці прибуття.
5. Utility-закляття без мап-ефектів поводиться як у 10a/10b (регресія): концентрація знімається, `map` не змінюється.

---

### Task 1: схема мап-ефектів, опис і редактор

**Files:** Create `lib/utils/spells/model/map-effects.ts`, Modify `lib/utils/spells/model/schema.ts` (додати до `SPELL_ONLY_EFFECTS`, `setWeather` — до варіантів `ChooseOneSchema`, refine `mapEffectAnchorFits` поруч із `utilityOnlyKindsAllowed`), `lib/utils/spells/model/execution.ts`, `lib/utils/battle/spell/cast/state.ts` (`SPELL_ONLY_KINDS` += 5 видів; рушій пропускає `setWeather` і в обраному варіанті `chooseOne`), `lib/utils/abilities/registry/effects/describe-spell-only.ts`, Create `components/spells/form/effects/editors/{FogSightEditor,ShowTokensEditor,SetWeatherEditor,WorldTravelEditor}.tsx` (`revealFog` і `remoteSensor` спільно використовують `FogSightEditor` з перемикачем руху), Modify `components/spells/form/effects/spell-only-editors.ts`, `messages/{uk,en}/{spellEditor,abilityRegistry}.json` (точні простори імен — за наявними ключами `sheetEffect`). Tests: sibling `__tests__` схеми, execution, describe і редакторів.

**Produces (`map-effects.ts`):**
- `RevealFogSchema = { kind: 'revealFog', radiusFeet: orFormula(5..600), rounds: orFormula(zoneRounds), at: 'aim'|'caster'|'target' (default 'aim') }`.
- `RemoteSensorSchema = { kind: 'remoteSensor', radiusFeet?: orFormula(5..600) /* без нього — fog.visionRadius */, rounds, at, move?: { feet: orFormula(5..600), by: 'action'|'bonusAction' } }`.
- `ShowTokensSchema = { kind: 'showTokens', radiusFeet, rounds, at, filter?: SpellTargetFilterSchema.pick({ creatureTypes, excludeCreatureTypes, tags }) }`.
- `SetWeatherSchema = { kind: 'setWeather', weather: z.enum([...WEATHER_KINDS, 'clear']) }`.
- `WorldTravelSchema = { kind: 'worldTravel', companions: z.number().int().min(0).max(20) }`.
- `MAP_EFFECT_SCHEMAS`, `type BattleMapEffect` (перші чотири), `mapEffectAnchorFits(def)` + `MAP_ANCHOR_ISSUE` (`spellEditor.validation.mapAnchor`).
- У `execution.ts`: `battleMapEffectsOf(def, optionIndex?): BattleMapEffect[]` (верхній рівень + обраний варіант `chooseOne`), `worldTravelOf(def)`, `castableOutOfCombat(spell: { executionMode?, definition?/spellEffects? })` = utility або є `worldTravel`.

- [ ] Тести схеми: кожен вид валідний у native і в utility; `at: 'aim'` з `targeting: self` → issue `mapAnchor`; `radiusFeet` 0/605 відхиляються; формула в `rounds` проходить; `chooseOne` з двома `setWeather` валідний; старі рядки без змін.
- [ ] `battleMapEffectsOf`: верхній рівень, варіант `chooseOne` за `optionIndex`, без індексу варіанти не беруться. `castableOutOfCombat`: native без `worldTravel` → false.
- [ ] Рушій: native-каст з `remoteSensor`/`setWeather`/`worldTravel` не падає й нічого не накладає на учасників (тест у `lib/utils/battle/spell/cast/__tests__`).
- [ ] Describe: «Око: радіус N фт, M раундів, рух 30 фт бонусною дією», «Жетони: …», «Погода: дощ / ясно», «Подорож до маркера світу (+N супутників)». Без сирих ключів.
- [ ] Редактори: числа + формула (наявне поле формули з редактора зони), `SelectField` для `at`, `by`, погоди. Фільтр `ShowTokens` — перевикористати наявний редактор фільтра цілей, не копіювати.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10c): map spell effects schema, descriptions and editors`.

### Task 2: чиста модель сенсора й `fogView`

**Files:** Modify `types/battle-grid.ts` (`SpellSensor`, `BattleMapConfig.sensors?`), Create `lib/utils/battle/fog/sensors.ts`, Modify `lib/utils/battle/fog/fog-view.ts`, `lib/utils/battle/fog/participant-visibility.ts` (`fogViewOf` передає `liveSensorsOf(ctx.map, participants)`), `lib/utils/battle/concentration/index.ts` (`castIdTaken` враховує ключі `sensors`). Tests: `lib/utils/battle/fog/__tests__/{sensors,fog-view}.test.ts`, `participant-visibility.test.ts`.

**Produces:**
```ts
export interface SpellSensor {
    casterId: string;
    spellId: string;
    spellName: string;
    kind: 'sight' | 'tokens';
    anchor: { cell: GridPoint } | { participantId: string };
    radius: number; // cells
    untilRound: number;
    eye?: true; // remoteSensor: drawn and movable
    move?: { feet: number; by: 'action' | 'bonusAction' };
    tokenIds?: string[];
    concentrationOf?: { casterId: string; castId: string };
}
```
- `liveSensorsOf(map, participants): ResolvedSensor[]` — визначає центр (позиція учасника-якоря через `centreCell`; якір без позиції, впалий або поза мапою → сенсор пропускається) і власника (`controlledBy` і `side` кастера; кастера немає → пропуск).
- `pruneExpiredSensors(map, round): BattleMapConfig | null` (`untilRound < round`, повертає null, якщо нічого не змінилось — як `pruneExpiredTerrain`).
- `dropDeadSensors(map, participants, anchorLive): BattleMapConfig | null`.
- `castsOnMap(map): Set<string>` — castId з `spellZones`, `terrain[].damage` і `sensors`.
- `fogView` (нове опційне поле `sensors`): у режимах `reveal`/`vision` сенсори глядача (`owner === viewerId` або `shareAllies` і та сама сторона) дають `visibleFrom(map, centre, radius, tileBlocksSight)` для `sight`. Для `tokens` учасники з `tokenIds` у межах `cellDistance ≤ radius` потрапляють у `visibleIds`, якщо не приховані. `bypass` без змін.

- [ ] Тести: сенсор гравця A відкриває клітинку за стіною лише з боку сенсора; гравець B без `shareAllies` її не бачить, з `shareAllies` бачить; сенсор ДМ-кастера не впливає на `fogHiddenForPlayers`; `tokens` показує ворога в радіусі за туманом, але не прихованого; якір-учасник упав → сенсор неактивний; режим `off` і лабіринт не змінюються; `pruneExpiredSensors` (межа `untilRound == round` лишається); `dropDeadSensors` з фейковим `anchorLive`; `castIdTaken` бачить сенсор.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10c): spell sensors in the fog-of-war view`.

### Task 3: бій — застосування при касті, життєвий цикл, дельта

**Files:** Create `lib/utils/battle/spell/map-effects.ts` (`spellMapEffects`), Modify `lib/server/battles/mutations/spell/cast-execute.ts` (один виклик після `spellTerrainEffects`, ланцюжком на `map`), `lib/utils/battle/spell/cast/utility.ts` (зберігати `concentration`, якщо `battleMapEffectsOf(def).length`), `lib/utils/battle/turn/advance-turn.ts` і `run-advance-turn-loop.ts` (`pruneExpiredSensors` поруч із `pruneExpiredTerrain`), `lib/utils/battle/pipeline/post-mutation.ts` (при COMPLETED прибрати всі сенсори; у `withPlacement` — `dropDeadSensors`, з урахуванням `result.scene.map`), `systems/d20/rules/concentration/sustain.ts` (`mapCarriesCast` → `castsOnMap(map).has(castId)`), `lib/utils/battle/pipeline/client-delta.ts` (`sensors` поза `baseOf`, `diffRecord`), `lib/utils/battle/client/apply-delta.ts` (`withRecord(…, 'sensors', …)`), `types/api.ts` (`ClientBattleDelta.scene.sensors`), `lib/utils/battle/map-storage/merge-header.ts` (`BATTLE_KEYS` += `sensors`), `messages/{uk,en}/battleLog.json` (`spellFx.sensorPlaced`, `spellFx.tokensSensed`, `spellFx.weatherChanged`, `spellFx.outOfBattleOnly`, `spellFx.noFog`). Tests: `lib/utils/battle/spell/__tests__/map-effects.test.ts`, наявні тести `cast-execute`/`utility`/`advance-turn`/`client-delta`/`apply-delta`/`sustain`.

**Produces:** `spellMapEffects({ map, effects, spell, caster, participants, targetIds, centre, round, concentrationOf, rules }): { map: BattleMapConfig | null; messages: LogLine[] }`.
- Радіус: `feetToCells(targetingNumber(radiusFeet, caster, TARGETING_BOUNDS.range), rules)`. Для `remoteSensor` без радіуса — `mapState.fog.visionRadius ?? FOG_DEFAULT_VISION_RADIUS` (передати у вхід). Тривалість: `untilRound = round + targetingNumber(rounds, caster, TARGETING_BOUNDS.zoneRounds) - 1` (та сама конвенція, що для зон — звірити з `zone-hazard.ts`).
- `showTokens.tokenIds` = учасники, для яких `matchesTargetFilter(p, filter, { spellLevel }, rules, { caster, map })`, без самого кастера.
- `setWeather` → `applyWeather(map, weather === 'clear' ? null : weather)`. `worldTravel` → лише рядок `outOfBattleOnly`.
- Застосовується тільки коли `!data.preview && result.success && !result.fizzled`. Немає мапи → рядок журналу без помилки.

- [ ] Тести: Clairvoyance (template, `at: 'aim'`) кладе сенсор з `anchor.cell = centre`. Arcane Eye як utility з концентрацією: після касту маркер концентрації живий, сенсор має `concentrationOf`. Збита концентрація (наявний тест-хелпер шкоди) → наступна мутація прибирає сенсор. Новий раунд після `untilRound` → сенсора немає. Завершення бою → сенсорів немає. `setWeather` у `chooseOne` з `optionIndex` → `map.weather`. Utility без мап-ефектів → `concentration` знято, `map` без змін (регресія). Дельта: зміна сенсора дає `scene.sensors`, а не повний `map`. `applyClientDelta` відтворює сенсор.
- [ ] `pnpm test:related <touched>` → PASS (сюди входить `lib/__tests__/d6pool-battle.test.ts`, якщо його зачепило). Коміт `feat(p10c): spell sensors, token sensing and weather applied by casts`.

### Task 4: операція `sensor-move` і показ сенсора на мапі

**Files:** Modify `lib/schemas/battles.ts` (`sensorMoveSchema = { sensorId, to: mapCellSchema }`), Create `lib/utils/battle/fog/sensor-move.ts` (`moveSensor`, за зразком `moveZone` без тригерів), `lib/server/battles/mutations/sensor-move/sensor-move-mutation.ts`, Modify `lib/server/battles/operations.ts` (`'sensor-move'`: MEMBER, `blockedByMode`, `rateLimitScope: 'abilityAction'`, `respond: 'wrapped'`), `lib/api/battle-ops.ts`, `lib/hooks/battles/useBattles.ts` (`useSensorMove`), `lib/hooks/battle/dm/useBattleActions.ts`, `lib/utils/battle/spell/movable-zones.ts` (`MovableZone.kind: 'zone' | 'sensor'`; `movableZonesOf` повертає й сенсори з `eye && move`), `lib/hooks/battle/scene/useZoneMove.ts` (мутація за `kind`), `lib/constants/api-errors.ts` (`SENSOR_MOVE_*` або перевикористати `ZONE_MOVE_*` — перевага за наявними), Create `components/battle/map/fog/MapSensorsLayer.tsx` (око в центрі й пунктирне коло радіуса; лише власник і ДМ), Modify `components/battle/map/layers/MapLayers.tsx` (або місце, де малюються зони), `lib/server/assistant/__tests__/helpers/coverage.ts` (нова операція), `messages/{uk,en}` (`battleLog.spellFx.sensorMoved`, підпис ока). Tests: `sensor-move.test.ts`, мутація, `MapSensorsLayer.test.tsx`, `BonusActionPicker`.

- [ ] `moveSensor`: лише `eye && move` (інакше `NOT_MOVABLE`). Не ДМ → `actorId === casterId` і свій хід. Дія чи бонусна дія вже витрачена → помилка. Відстань від поточного центру ≤ `move.feet` (`cellDistance × cellFeetOf`). Ціль у межах мапи. Сенсор з якорем-учасником стає `{ cell }` після руху.
- [ ] Тести: 403 чужому гравцю, 422 задалеко, витрачається бонусна дія, ДМ рухає без витрати, дельта лише `sensors` + учасник. Шар: гравець-власник бачить око, інший гравець — ні, ДМ — так. `BonusActionPicker` показує «Перемістити око».
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10c): movable remote sensor with map overlay`.

### Task 5: подорож світом закляттям — сервер

**Files:** Modify `lib/schemas/out-of-combat.ts` (`utilityCastSchema` += `travel?: { markerId: string(1..100), companionIds?: string[] max 20 }`), Create `lib/server/world/travel-destinations.ts` (`travelDestinationsFor(campaignId, characterId, isDM)` → `{ maps: { id, name, markers: { id, name, x, y }[] }[] }`, `assertKnownMarker`), Create `lib/server/characters/operations/travel-destinations.ts` + `app/api/campaigns/[id]/characters/[characterId]/travel-destinations/route.ts` (GET, власник або ДМ), Create `lib/server/characters/core/utility-cast-travel.ts` (`prepareSpellTravel(gate, spell, body)` до транзакції і `commitSpellTravel(prepared, userId)` після), Modify `lib/server/characters/core/utility-cast-handler.ts` (`castableOutOfCombat` замість `isUtilitySpell`; для native з `worldTravel` пропускаються `sheetEffect`/`askDm`; виклики двох функцій; `log.data.travel = { mapId, markerName, companions }`), `lib/utils/world/travel.ts` (експорт `planArrival`), `types/world.ts` (`TRAVEL_KINDS` += `'teleport'`), `lib/constants/api-errors.ts` (`OOC_CAST_BAD_DESTINATION`, `OOC_CAST_TRAVEL_REQUIRED`), `lib/utils/characters/resources/describe-log.ts`, `lib/server/assistant/__tests__/helpers/coverage.ts`, `messages/{uk,en}` (`errors.*`, `rest.log.spellTravel`). Tests: `utility-cast-travel.test.ts`, `travel-destinations.test.ts`, регресія `utility-cast-handler`, describe-log.

- [ ] `prepareSpellTravel`: є `worldTravelOf(def)`, а `body.travel` відсутній → 422 `OOC_CAST_TRAVEL_REQUIRED`. Маркер не з цієї кампанії або не у `travelDestinationsFor` кастера → 422 `OOC_CAST_BAD_DESTINATION`. Супутників > `companions`, не активні герої кампанії або на іншій карті, ніж кастер з позицією → 422 `OOC_CAST_BAD_TARGETS`. `assertNotInActiveBattle` для всіх мандрівників.
- [ ] `commitSpellTravel`: `readPositions` → `planArrival(ids, { x, y } маркера)` → `commitTravel({ dest: карта маркера, kind: 'teleport', toMarkerId, rest: 'none' })` → `publishWorldChanged`. Годинник не чіпати.
- [ ] Провал тесту касту (тестова система, фейковий `castTest`) → журнал є, переміщення немає.
- [ ] Тести: гравець-власник телепортує себе й супутника до видимого маркера (позиції, reveal-точка лише в пункті прибуття, лог `kind: 'teleport'`). Маркер у тумані → 422. ДМ кастує до будь-якого маркера. Native Teleport кастується з аркуша, а native без `worldTravel` → 422 `OOC_CAST_NOT_UTILITY` (регресія). `destinations` для гравця не містить прихованого шару. Чужий гравець → 403.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10c): world travel spells cast from the sheet`.

### Task 6: подорож світом — клієнт і журнал

**Files:** Modify `lib/api/characters.ts` (`getTravelDestinations`), `lib/hooks/characters/keys.ts` (`travelDestinations: (campaignId, characterId) => [...]`), Create `lib/hooks/characters/useTravelDestinations.ts` (+ barrel), Modify `lib/hooks/characters/useCastTargets.ts` (для `worldTravel`: `picks` = супутники, `limit = companions + 1`, кастер закріплений), `components/character-profile/hero/UtilityCastButton.tsx` (`SelectField` «Куди» з групуванням «Карта · Маркер»; без вибору кнопка неактивна; показ за `castableOutOfCombat`), `components/character-profile/hero/ProfileSpellBook.tsx` (`castableOutOfCombat`), позначка «діє на бойовій мапі» для закляття з `battleMapEffectsOf(...).length` і без `worldTravel` (там само, де позначка utility з 10a), бейдж `teleport` у журналі подорожей світу (`components/world/...` — компонент, що мапить `kind` → бейдж), `messages/{uk,en}` (`characterProfile.spellBook.travelTo|travelNoDestinations|mapOnly`, `world.*.teleport`). Tests: компоненти й хук у sibling `__tests__`.

- [ ] Тести: кнопка з `worldTravel` вимагає вибір маркера й передає `travel: { markerId, companionIds }` без кастера. Без пунктів призначення — текст «Немає відомих місць». Native без `worldTravel` → кнопки немає. Журнал світу показує бейдж «Телепорт». Тост успіху називає маркер.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10c): destination picker for travel spells`.

### Task 7: дані й вердикти

**Files:** `scripts/srd/overrides/spells-utility.ts` (хелпери `sensor(...)`, `tokens(...)`, `weather(...)`, `travel(companions)`; рядки нижче), `data/templates/grim-d100/spells.json` (+ `i18n/uk.json`, якщо з'являються тексти), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`.

- [ ] До змін: `pnpm content:coverage --template srd-5.2` і `--template grim-d100` → записати числа.
- [ ] SRD (за 2024-текстом, межі схеми — 600 фт дальності):
  - Arcane Eye → utility, template-точка 30 фт, `remoteSensor { radiusFeet: 30, rounds: 600, at: 'aim', move: { feet: 30, by: 'bonusAction' } }` + `sheet(1,'hour')` + `askDm()`, концентрація → FULL.
  - Clairvoyance → utility, template-точка 600 фт, `remoteSensor { rounds: 100, at: 'aim' }` + `sheet(10,'minute')` + `askDm()` → FULL.
  - Scrying → utility `askDm()` + `sheet(10,'minute')` → FULL (`ILLUSION_INFO` знято).
  - Control Weather → utility, `chooseOne` з `setWeather` (`clear`, `rain`, `storm`, `snow`, `blizzard`, `fog`) + `sheet(8,'hour')` → FULL.
  - Control Water → template cube, зона `difficult` на 100 раундів, концентрація → PARTIAL `WATER_SHAPES` (Flood/Redirect/Whirlpool лише текстом).
  - Hallow → template circle 60 фт, зона з `barrier.who` за типами істот (celestial, elemental, fey, fiend, undead), якщо `who` це вміє; інакше лише текст → PARTIAL `HALLOW_EXTRA`.
  - Teleport → лишити `teleportSelf` + `worldTravel { companions: 8 }` → FULL. Word of Recall → `worldTravel 5` → FULL. Teleportation Circle → `worldTravel 20` → FULL. Transport via Plants → `worldTravel 8` → FULL. Plane Shift → `worldTravel 8` → PARTIAL `PLANE_SHIFT_BANISH`. Astral Projection → `worldTravel 8` + `sheet` → PARTIAL `ASTRAL_BODY`. Gate → `worldTravel 20` → PARTIAL `GATE_SUMMON`. Demiplane → `worldTravel 8` → PARTIAL `DEMIPLANE_ROOM`. Divine Word і Forbiddance без змін.
- [ ] Grim: cradle-kin → `showTokens { radiusFeet: формула FelB→фути, rounds: формула FelB, at: 'caster', filter: { excludeCreatureTypes: ['undead','construct'] } }` → FULL (якщо формула радіуса в ярдах не виражається — PARTIAL `FORMULA_RANGE`). scout-sight і prowler-sight → `remoteSensor` з формулами + `move` → PARTIAL `SENSOR_SELF_BLIND`. root-survey → `askDm()` → FULL. favouring-gale і stilled-sails → NARRATIVE. Решта `MAP_UTILITY` (huntmaster-trail, leaf-light-tread, mire-stride, surface-stride, spanning-light) — без змін, лише перевірити ключ.
- [ ] Після змін — ті самі команди. Очікування (±2 через судження): SRD 166/111/51/12 → ≈174/116/38/12; Grim 57/109/59/27 → ≈59/105/59/29. Відхилення пояснити в STATUS. Шаблони НЕ публікувати.
- [ ] Тести даних: `pnpm test:run scripts/templates` і тести overrides (`scripts/srd/**/__tests__`) → PASS. `srd:build` не запускати повністю (псує `classes.json`, хвіст 10b). Брати лише крок збирання spells або відкотити `classes.json`.
- [ ] Коміт `data(p10c): sensors, weather and world travel in templates; verdicts`.

### Task 8: whatsNew і документація

**Files:** `lib/onboarding/whats-new.ts` (`{ id: '2026-12-06-map-spells', date: <дата коміту>, audience: 'all' }`), `messages/{uk,en}/whatsNew.json`, `docs/architecture/battle.md` (розділ «Мапа, Ч10c (покриття здібностей)»: сенсори, дельта, життєвий цикл), `docs/architecture/map-modes.md` (рядок: сенсори в режимах ігноруються через `hasMapMode`), `docs/architecture/abilities.md` (мап-ефекти закляття), `docs/architecture/world-map.md` («Подорож закляттям»: `teleport`, фільтр відомих маркерів), `docs/STATUS.md` (рядок Ч10c + хвости).

- [ ] Тексти whatsNew обома мовами без сирих ключів (`pnpm test:related lib/onboarding/whats-new.ts`).
- [ ] Коміт `docs(p10c): architecture, status and whats-new`.

### Task 9 (контролер, не виконавець): гейти кінця гілки
`pnpm test:ratchets`, один повний `pnpm test:run`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`; одне Opus-рев'ю + один фікс-прохід; `/simplify` (1 агент). Merge лише після «так», push не робити.

**Живий прогін (контролер, пізніше, `next start` на локальній БД):** туман `vision`, гравець кастує Arcane Eye у кімнату за стіною → бачить ворога, друга вкладка гравця без `shareAllies` — ні; око рухається бонусною дією; збита концентрація → туман повертається. Clairvoyance у режимі `reveal`. Control Weather → дощ у всіх вкладках. Cradle-kin (Grim) → жетони в радіусі. Teleport з аркуша гравця до видимого маркера з супутником → позиції й бейдж «Телепорт» на мапі світу; маркер у тумані відсутній у списку.

## Відкриті питання власнику
- Позиції сенсорів ворожих ДМ-кастерів приходять у payload усім гравцям (малює їх лише ДМ) — так само, як приховані зони. Якщо це неприйнятно, потрібне серверне вирізання `map.sensors` у `clientMapOf` для гравців (окрема задача).
- Гравець може закляттям перемістити героя іншого гравця (як «willing creature»). Альтернатива — лише власних героїв або згода. Зараз рішення «дозволено, у журналі записано, хто це зробив».

## Хвости (свідомо поза 10c)
- `showTokens` фіксує склад при касті: пізніше призвані істоти не відчуваються.
- Відкриття мапи світу закляттям (фігура з довільним радіусом), сліпота кастера на час сенсора, бан на інший план у бою, корабельні заклинання Grim.
- Погода не повертається сама після кінця концентрації Control Weather.
- Подорож не атомарна з транзакцією касту (як тік годинника в 10b).
