# Покриття здібностей — Частина 8a: зони, стіни, пастки, придушення

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (розділ «Частина 8a»). Аудит: `docs/superpowers/research/2026-11-28-content-gaps/` + `verdicts.json`. Від main 7303ed58c.

## Межі

Входить: рухомі зони, `onTurnEnd`/`onRound`/`onMove`, бар'єри, пастки, стіни (форми, зір, снаряди, укриття, сегменти з HP), придушення магії/станів, Grim ZC.

Не входить (рішення власника 2026-12-03):
- **Світло** (`zone.light`, `inLight`, LIGHT_LEVELS/LIGHT_VISION, Grim AURA_LIGHT_BLIND) → окрема частина **8c** після 8b.
- **`storedSpell`** (Glyph of Warding з вкладеним заклинанням) — відкладено; Glyph кодується варіантом «вибухові руни».
- Приховування пасток із даних гравця — ні; `hidden` лише візуальний.

## Перевикористання

- Зони: `targeting.zone` (`lib/utils/spells/model/schema.ts` `zoneSchema`/`ZoneTriggerSchema`), рантайм `SpellZoneRuntime` + клітинки `TerrainCell.zoneId` (`types/battle-grid.ts`), створення `lib/utils/battle/spell/zone-hazard.ts`, тригери `zone-triggers.ts`/`zone-fire.ts` (`fireTrigger`, hitKey «раз на хід»), рух `spellZonesMove`, старт ходу `zoneTurnStart` (`turn/turn-start.ts`), прострочення `pruneExpiredTerrain` (`grid/terrain.ts`), концентрація `sweepDeadZones`.
- `anchoredZone` (`spell/anchored-zone.ts`) — для `suppress`.
- Стіни/рух/зір: `searchPaths` (`grid/path.ts`), `lineOfFire` (`grid/line-of-fire.ts`), `grid/geometry.ts` (непрохідність `wall|barrier`), `vision/shadowcast.ts`, `fog/reveal.ts`.
- Атака: `lib/server/battles/mutations/attack/` + `attack-phase/run-attack-phase.ts` (наявний прапор `cover`), опори/вразливості — наявні хелпери шкоди.
- Мутації — `runBattleMutation` + дельти `ClientBattleDelta`; вибір клітинки на мапі — наявний режим таргетингу касту.
- Редактор: `components/spells/form/effects/ZoneTriggerEditor.tsx`, `editors/CreateTerrainEditor.tsx`, `lib/utils/spells/editor/spell-only.ts`, `describe-spell-only.ts`.
- Метрика: `pnpm content:coverage` (`scripts/content/ability-coverage.ts`), вердикти вручну в `verdicts.json`.

Нове потрібне, бо жодного механізму руху зони, бар'єра для руху, сегментів стін чи придушення ефектів у коді немає.

## 1. Зони

Усі поля — необов'язкові в `zoneSchema`, копіюються в `SpellZoneRuntime` при створенні. Зона з будь-яким із нових полів реєструється в `spellZones` навіть без тригерів/концентрації.

### 1.1 Рухома зона — `move?: { feet: number; by: 'action' | 'bonusAction' | 'drift' }`
- При створенні рантайм зберігає `offsets: GridPoint[]` (клітинки відносно `centre`).
- Мутація **`zone-move`**: route `app/api/campaigns/[id]/battles/[battleId]/zone-move/route.ts`, Zod `{ zoneId: string, to: GridPoint }`; `lib/server/battles/mutations/zone-move/zone-move-mutation.ts`; чистий рушій `lib/utils/battle/spell/zone-move.ts` (`moveZone(map, participants, zoneId, to, ctx)`).
- Перевірки: актор = кастер зони (або ДМ), хід актора, `by` ∈ action|bonusAction і відповідна дія не витрачена, відстань центр→`to` ≤ `feet`, нові клітинки в межах мапи. Помилки — ключі в `lib/constants/api-errors.ts`.
- Ефект: старі клітинки зони стираються, нові малюються зі збереженням terrain-прапорів; витрачається дія; кожному учаснику, якого зона нова накрила, — `onEnter` (hitKey зони: раз на хід); тим, хто вийшов, — `onExit`.
- `drift`: у `zoneTurnStart` кастера — зсув на `feet` у напрямку від кастера (вектор кастер→центр, округлений до клітинок; якщо кастер у центрі — без зсуву); без витрати дій; та сама обробка входу.
- UI: дія кастера «Перемістити зону» (лише для зон із `by` ≠ drift, якщо дія доступна) → вибір клітинки → хук `useZoneMove` → `lib/api/battles` обгортка.
- Закриває: Moonbeam, Cloudkill, Incendiary Cloud, Gust of Wind, Create Whirlwind (джин), Conjure Animals (якщо решта ключів дозволяє).

### 1.2 `onTurnEnd?: ZoneTrigger`
Хук у кінці ходу учасника (місце — там, де закінчується хід перед `advanceTurn`); для учасників у зоні — `fireTrigger` з окремим hitKey `zoneId:end`. Wall of Thorns та ін.

### 1.3 `onRound?: Array<{ round: number } & ZoneTrigger>` (≤5)
На старті ходу кастера: `n = round − castRound + 1`; запис із `round === n` спрацьовує для всіх учасників у зоні (фільтр `side`). Storm of Vengeance, Tsunami.

### 1.4 `onMove?: { perFeet: number } & ZoneTrigger`
У `spellZonesMove`: кількість кроків шляху, що закінчуються в клітинці зони, × `cellFeetOf(rules)` / `perFeet` (вниз) = кількість спрацювань; кожне — окремий виклик тригера без hitKey-обмеження. Spike Growth переходить з `onEnter` на `onMove { perFeet: 5 }`.

### 1.5 Бар'єр — `barrier?: { blocks: 'enter' | 'exit' | 'both'; who: 'enemies' | 'all' | { tags: string[] } }`
- `searchPaths` отримує список бар'єрних зон; крок `a→b` заборонений, якщо (enter: `a` поза зоною, `b` у зоні; exit: навпаки; both: будь-який перетин межі) і рухач підпадає під `who` (`enemies` = інша сторона від кастера; `tags` — теги істоти, як у фільтрах Ч4).
- Те саме — у `zone-move`/`drift`: зона з бар'єром не переміщується на клітинку з учасником, якого вона б заблокувала (YAGNI: такі зони не мають `move`; валідація лише на рівні схеми — `barrier` і `move` несумісні).
- Antilife Shell, Forcecage, Magic Circle, Tiny Hut, Private Sanctum, Forbiddance, Hallow (частково).

### 1.6 Пастки — `hidden?: true`, `consumeOnFire?: true`, `rounds` необов'язковий
- `rounds` відсутній → `untilRound` не ставиться; `pruneExpiredTerrain` прибирає лише клітинки з `untilRound`, крім `barrier`-клітинок без строку, що вже вважаються простроченими (поведінку для DM-бар'єрів зберегти — умова за `zoneId`).
- `hidden`: клієнт гравця не малює клітинки/контур зони, ДМ і кастер бачать (візуально; дані їдуть усім). Перше спрацювання знімає `hidden`.
- `consumeOnFire`: після першого спрацювання будь-якого тригера зона видаляється (`removeSpellZones`).
- Alarm: тригер `onEnter` з ефектом-записом у лог (наявний `note`/лог-ефект; якщо нема — `effects: []` + запис «зона спрацювала»).
- Glyph of Warding (руни), Symbol, Alarm, Guards and Wards (частково), Programmed Illusion (частково).

### 1.7 Grim ZC
Перевірити, що `ZoneTriggerSchema.effects` приймає WFRP-стани (module-effect/applyCondition після Ч6/MC). Якщо так — лише дані Murk Bank, Briar Thicket, Furnace Burst; якщо ні — дозволити той самий ефект, що в `spellEffects`.

## 2. Стіни — розширення `createTerrain`

- `shape: 'cell' | 'line' | 'ring' | 'dome'`; `ring`/`dome` — периметр кола радіуса `radiusFeet` навколо цільової клітинки (клітинки з учасниками пропускаються, як для `line`); `dome` = `ring` + `blocksSight: true` за замовчуванням.
- `blocksSight?: boolean` — за замовчуванням `true` для `wall`; `false` → прозора стіна (Wall of Force): `shadowcast`/`fog/reveal` пропускають, рух блокується.
- `blocksFire?: true` — клітинка прохідна для руху, але `lineOfFire` для дистанційних атак через неї заблоковано (Wind Wall). Новий `TerrainCell.blocksFire`.
- `cover?: 'half' | 'threeQuarters'` — `TerrainCell.cover`; у `run-attack-phase` якщо лінія атаки проходить через таку клітинку (не клітинку атакуючого) → +2/+5 AC цілі (максимум серед клітинок; не сумується з наявним `cover` від істот — береться більше). Blade Barrier.
- `segment?: { feet: number; ac: number; hp: number | Formula; vulnerable?: DamageType[]; resistant?: DamageType[]; immune?: DamageType[] }`:
  - Створення ріже клітинки стіни на сегменти по `feet / cellFeet` клітинок; `BattleMapConfig.wallSegments?: Record<segmentId, WallSegment>` де `WallSegment = { ac, hp, maxHp, cells: string[], mods, zoneId?, untilRound? }`; `TerrainCell.segmentId`.
  - Атака: схема мутації attack отримує альтернативу `targetSegmentId` (взаємовиключно з учасником). Кидок атаки проти `ac` сегмента (без переваг/станів цілі), шкода — кидок атаки з модифікаторами опору/вразливості/імунітету; без критичних ефектів, райдерів, тригерів on-hit. HP 0 → клітинки й сегмент видаляються. Дельта: зміна `map` (terrain + wallSegments) + лог.
  - UI: у майстрі атаки клітинка сегмента в досяжності — ціль (контур сегмента, HP-бар).
  - Прострочення/концентрація прибирають і сегменти.
  - Wall of Stone, Wall of Ice.

## 3. Придушення

- `anchoredZone.suppress?: 'magic'` (і `zoneSchema.suppress?: 'magic'`): учасник, що стоїть у такій зоні, — `collectModifiers` пропускає модифікатори з активних ефектів, джерело яких — заклинання іншого кастера (не власника зони); плюс наявний маркер `disable_spell_casting`. Перевірка через предикат `suppressedAt(map, participants, p)` у `lib/utils/battle/spell/`; `collectModifiers` отримує його через наявний контекст (без імпорту `lib/server`). Antimagic Field.
- Ефект заклинання `suppressConditions { conditions: ConditionKey[]; rounds | duration }`: позначає наявні стани цілі як призупинені (`ActiveEffect.suppressedUntil`), читачі станів пропускають призупинені; після закінчення — діють знову. Calm Emotions.

## 4. Редактор і i18n

Нові поля в `ZoneTriggerEditor`/зональному редакторі (move, onTurnEnd, onRound, onMove, barrier, hidden, consumeOnFire, suppress) і `CreateTerrainEditor` (shape ring/dome, blocksSight, blocksFire, cover, segment); describe-рядки в `describe-spell-only.ts`; ключі в `messages/{uk,en}/*.json`; помилки API — `api-errors.ts`. Whats-new запис + `whatsNew.<id>` в обох мовах.

## 5. Дані й метрика

- SRD: `scripts/srd/overrides/*` → `data/templates/srd-5.2/spells.json` (+ monster action Create Whirlwind); Grim: `data/templates/grim-d100/spells.json`.
- Кодуються: Moonbeam, Cloudkill, Incendiary Cloud, Gust of Wind, Create Whirlwind, Conjure Animals, Storm of Vengeance, Tsunami, Spike Growth, Wall of Thorns, Stinking Cloud (якщо `onTurnEnd`/наявна відмова дії закриває), Antilife Shell, Forcecage, Magic Circle, Tiny Hut, Private Sanctum, Forbiddance, Hallow, Prismatic Wall (шари — частково), Blade Barrier, Wall of Ice, Wall of Stone, Wind Wall, Wall of Fire (ring), Glyph of Warding, Symbol, Alarm, Antimagic Field, Calm Emotions, Murk Bank, Briar Thicket, Furnace Burst.
- `verdicts.json`: прибрати закриті ключі, FULL де ключів не лишилось → `pnpm content:coverage --template srd-5.2|grim-d100`, приріст у STATUS. Очікування ≈ +22–26 FULL.
- Нові uk-записи словника SRD — перекласти. Шаблони не публікуються (публікація — в кінці епіку).

## 6. Тести й ворота

- Юніти (`__tests__/` поряд): `zone-move` (зсув форми, витрата дії, onEnter накритим, межі мапи, не кастер → помилка), drift, onTurnEnd, onRound розклад, onMove підрахунок кроків, barrier enter/exit/both + who, пастки (hidden знімається, consumeOnFire, безстрокові не прострочуються), ring/dome геометрія, blocksSight=false, blocksFire, cover +2/+5, сегменти (розрізання, атака, опори, HP 0 видаляє клітинки), suppress magic у `collectModifiers`, suppressConditions; схема `zoneSchema` (`barrier`+`move` несумісні).
- Агенти — лише точкові тести; наприкінці один повний `test:run`, `tsc`, `cycles`, `lint:dirs --changed main`, ратчети (system-surface, system-core-imports, ui-scale, scope-size, route-namespaces, openapi, statblock-guard, fields-contract).
- Документи: `docs/architecture/battle.md` (зони, виправити застаріле «600» → 14400), `map-modes.md` (стіни/сегменти), `docs/STATUS.md`.
