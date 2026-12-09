# Ч11d — перерахунок групи B (світові об'єкти, терен, бар'єри, пастки, зони, подорожі, площі): 61 рядок

Дата: 2026-12-09, main `6bbfd94f0`. Код не змінювався. Канон — `description` у `data/templates/srd-5.2/spells.json`. Зараз у групі: **PARTIAL 43 / NONE 18 / FULL 0**.

## 0. Що перевірено в коді

- **Джерела даних.** Ручні рядки — `scripts/srd/overrides/spells-utility.ts` (більшість групи), `spells.ts` (зони/стіни: fire-storm, gust, incendiary, meteor, stinking, storm, tsunami, web, wind-wall, telekinesis, heat-metal, wall-of-ice, disintegrate), `spells-riders.ts` (blight, divine-word). Без override (open5e-конвертер `scripts/srd/convert/spells.ts`): **prismatic-wall** (див. баги).
- **Хелпер `narrative()`** (`spells-utility.ts:53`) дає `mark`+`note` → класифікатор `markUnread` → **NONE незалежно від вердикту** (`scripts/content/lib/classify.ts:53,76`). Так записані arcane-lock, contingency, create-*, creation, fabricate, feather-fall, forbiddance, guards-and-wards, knock, mansion, mending, passwall, rope-trick, secret-chest, stone-shape. D-правка = `utility(...)` (`executionMode: 'utility'` → вердикт ручний).
- **Прецеденти utility FULL:** `water-walk`, `locate-object`, `meld-into-stone`, `gentle-repose` (`utility` + `sheet`/`askDm`). **Подорожі FULL:** `teleportation-circle`, `word-of-recall`, `transport-via-plants` (`mark`+`note`+`worldTravel`), `teleport`. **NARR utility:** `purify-food-and-drink`, `druidcraft`, `prestidigitation`.
- **Зони** (`lib/utils/spells/model/zone-schema-factory.ts`, `zone-schema.ts`): `terrain difficult|obscured|blocksSight`, `light`, `side enemies|all`, тригери `onEnter/onTurnStart/onExit/onTurnEnd/onRound[≤10]/onMove`, у тригері `who {tags, exceptTags}`, `save`, `saveHalf`, `pull: 'centre'`; `move {feet ≤120, by action|bonusAction|drift}` (drift — **завжди від кастера**, `zone-schedule.ts:227-241`, onRound стріляє **до** drift `:216-224`); `barrier {enter|exit|both, who enemies|all|{tags}, test}` (`zone-barrier.ts`), **barrier і move взаємовиключні** (схема); `blocksMissiles {groups}` читає **лише WFRP** (`zone-missile.ts`, `systems/wfrp/rules/combat/resolve-attack/ranged.ts:314`); `hidden`, `consumeOnFire`, `suppress: magic`.
- **Терен/стіни:** `createTerrain wall|difficult`, `cell|line|ring|dome`, `blocksSight`, `blocksFire` (блокує всі постріли й шаблони), `cover`, `segment {ac,hp,...}` → `map.wallSegments`, атака по сегменту `attackSegmentMutation`. Двері карти: `map.doors` + `battle_map_state.doors`, мутація `map-door-toggle` (ДМ може lock/unlock; гравець — лише open). `map-edge-remove` (ДМ) ламає/відновлює ребра. **Жодного ефекту заклинання, що пише двері/ребра, немає.**
- **Поза мапою:** `leaveMap banish|ethereal|engulfed` (`kinds.ts:56`), повернення `settleReturns`. **Висоти/падіння немає** (лише HOMM `airborne` для `dive`); `movementMode fly|climb|swim|hover`. `inputDice` («висота падіння») уже є.
- **Тригер `effectExpired`** для грантів (`pipeline/grant-expiry.ts:65`) — готовий «наслідок після кінця» (прецедент Slow/lethargy, `spells.ts:432`).
- **`chooseOne`** (`schema.ts:592`) приймає `NonRandomEffect`, grant, summon, transform, weapon, `setWeather`, system — **не** `createTerrain`/зону/таргетинг.
- **Прапорці для захисних кіл є:** `disadvantageForAttackers {vsCreatureTypes}`, `conditionImmunity [charm, fear]`, `ignoreDifficultTerrain`.
- **Баг рушія (stinking-cloud):** `resetTurnFlags` читає `original` — учасника **до** `zoneTurnStart` (`lib/utils/battle/turn/turn-start.ts:421-439` vs `:323`), тож `skip_action`/`no_bonus_action`, накладені зоною на початку ходу, цей хід не забирають; звичайні ефекти тікають на кінці ходу, тобто заборона б'є **наступний** хід.
- **Немає:** «willing» (союзник без сейву), автопровалу сейву за типом (`saveModeIf` лише adv/dis), disarm/падіння предмета, призову «за CR», кількості призову за формулою (`count ≤ 4`, число).

## 1. Рядки

Легенда: D — лише дані/вердикт; † — правило «підсистеми немає»; ID — можливість з §2. Вердикт після: a / b / c.

| slug | зараз | канон: бойово значуще | рушій зараз | чого бракує | пропозиція | після a/b/c | розмір |
|---|---|---|---|---|---|---|---|
| alarm | P ALARM_DESIGNATE | сповіщення про вхід, виключені істоти | hidden-зона, onEnter note | виключення | D: `zone.side: 'enemies'` | F/F/F | D |
| animate-dead | P OBJECT_TARGETING | кістки/труп → скелет/зомбі | chooseOne summonInline | труп як ціль (†: наявність трупа = як матеріал); `upcastEvery: 1` дає +1, канон +2 | D: вердикт, виправити апкаст (+2/рівень) | F/F/F | D |
| animate-objects | P OBJECT_TARGETING | кількість = мод. характеристики; Animated Object | chooseOne за розміром, `count: 4` | об'єкти († як вище); count за формулою (група C); стати схожі на 2014 | D: вердикт+стати; C: `count` формулою | P/F/F | S(C) |
| antilife-shell | P BARRIER_FOLLOW,REACH | 10-фт еманація рухається з кастером; не пускає не-нежить/не-конструктів; кінець, якщо проштовхне | статичний barrier enemies | бар'єр на `anchoredZone`; `exceptTags`; кінець при проштовхуванні. REACH — геометрично зайве (10 фт > досяжність 5) | BARRIER-ANCHOR | P/P/F | M |
| arcane-lock | N WORLD_OBJECTS | замкнути двері магічно | narrative | ефект на двері карти | D: `utility()`; DOOR-1 | P/P/F | M |
| astral-projection | P ASTRAL_BODY | подорож на Астрал | mark+note+worldTravel | † подорожі між планами | D: вердикт (прецедент teleportation-circle) | F/F/F | D |
| blight | P OBJECT_TARGETING | рослина-не-істота в'яне; Plant авто-провал | save CON, `saveModeIf` disadvantage | об'єкт †; авто-провал | D: ключ → SAVE_AUTOFAIL_IF; C: `saveModeIf mode: 'autoFail'` | P/F/F | S(C) |
| contingency | N SPELL_STORED_TRIGGER | заклинання ≤5 спрацьовує за тригером на себе | narrative | збережене заклинання + тригер | D: `utility(SELF,[sheet(10,'day'),askDm()])`; STORED-SPELL | P/P/F | L |
| continual-flame | P WORLD_OBJECTS | світло 20/20 з предмета | `emitLight` на носія | — (предмет у руках = носій; † предмети на мапі) | D: вердикт | F/F/F | D |
| control-water | P WATER_SHAPES | 4 режими; бойовий — Whirlpool (тяга 10 фт, STR half 2d8) | куб 100 difficult | вибір режиму; вир. Flood/Part/Redirect — † (вода, судна) | CAST-VARIANT + зона вир (`pull: 'centre'`, onEnter/onTurnEnd STR half) | P/P/F | M |
| create-food-and-water | N WORLD_OBJECTS | їжа/вода | narrative | підсистеми виживання немає | D: `utility()` + NARR (прецедент purify) | NARR | D |
| create-or-destroy-water | N WORLD_OBJECTS | дощ гасить вогонь; знищити туман у кубі 30 | narrative | розвіяти туман-зону | D: `utility()`; ZONE-DISPERSE у chooseOne | P/F/F | S |
| create-undead | P OBJECT_TARGETING | 3 гулі; апкаст 4–6 гулів/гасти/вайти/мумії; лише вночі | summonInline Ghoul ×3 | труп †; апкаст-варіанти (C) | D: ключ → UPCAST_SUMMON_CHOICE (C) | P/P/F | M(C) |
| creation | N WORLD_OBJECTS | предмет ≤5-фт куб на години | narrative | † крафт/предмети | D: `utility()` | F/F/F | D |
| dancing-lights | P WORLD_OBJECTS | 4 вогні dim 10, бонус — пересунути 60 | `emitLight` на кастера | світло в точці, рух | D: зона circle 10 `light: 'dim'`, `move {60, bonusAction}`, range 120 | F/F/F | D |
| demiplane | P DEMIPLANE_ROOM | двері в кімнату | mark+note+worldTravel | † позавимірний простір | D: вердикт | F/F/F | D |
| disintegrate | P OBJECT_TARGETING | 0 HP → пил (смерть без стабілізації); руйнує об'єкт/силову стіну (Wall of Force) або 10-фт куб | шкода 10d6+40 | смерть на 0 (C); ціль — стіна/сегмент | C: `dealDamage.lethalAtZero`; TERRAIN-CARVE (ціль — клітинки/сегмент стіни) | P/P/F | M |
| divine-word | P TRAVEL_PLANAR | усі обрані в 30 фт; C/E/F/F на провалі — вигнання на 24 год | **одна** ціль; HP-сходи є | масова ціль; вигнання | D: `area enemy 20, range 30`; `when targetCreatureType [celestial,elemental,fey,fiend] → leaveMap banish 14400` | F/F/F | D |
| elementalism | N WORLD_OBJECTS | дрібні стихійні ефекти | narrative | механіки немає | D: `utility()` + NARR (прецедент druidcraft/prestidigitation) | NARR | D |
| fabricate | N WORLD_OBJECTS | крафт із сировини | narrative | † крафт | D: `utility()` | F/F/F | D |
| feather-fall | N FALL_DAMAGE_MODEL | реакція: без шкоди від падіння (до 5) | narrative, `mark 1 раунд` (канон 1 хв) | моделі падіння немає; reverse-gravity дасть шкоду від падіння | D: `utility()`; FALL-1 | P/F/F | S |
| fire-storm | P COMPOSITE_AREA_SHAPE | до 10 кубів 10 фт, суміжних | один куб 10 | багатоточкова площа | MULTI-AREA | P/P/F | M |
| floating-disk | P WORLD_OBJECTS | диск на 500 фунтів слідує | summonInline hp null | † вантаж | D: вердикт | F/F/F | D |
| forbiddance | N MOVEMENT_BARRIER,TRAVEL_PLANAR | обрані типи: вхід/кінець ходу 5d10 radiant/necrotic; без телепорту в зону | narrative | зона з `who.tags`; заборона телепорту | D: куб 200, rounds 14400, onEnter+onTurnEnd `who {tags: 6 типів}` 5d10; ZONE-NOTELEPORT | P/F/F | S |
| forcecage | P CAGE_BOX_SPELL_BLOCK,CAGE_PUSH_OUT | клітка 20 / ящик 10; ящик блокує заклинання; часткові виштовхуються; вихід телепортом — CHA | куб 20, barrier all | вибір форми; блок заклинань; виштовхування; CHA при телепорті | CAST-VARIANT + ZONE-SPELLBLOCK + ZONE-NOTELEPORT (зі збереженням CHA) + push-out при касті | P/P/F | M |
| gate | P GATE_SUMMON | портал; названа істота з'являється | mark+note+worldTravel | хто прийде — рішення ДМ (наявний `add-participant`) | D: `+askDm()`, вердикт († портал) | F/F/F | D |
| glyph-of-warding | P TRAP_AREA_BLAST,STORED_SPELL | вибух 20-фт сфера, тип шкоди на вибір; або збережене заклинання ≤3 | 5-фт пастка б'є лише того, хто ввійшов, fire | сфера при спрацюванні; вибір типу; spell glyph | TRAP-ARM + CAST-VARIANT + STORED-SPELL | P/P/F | L |
| guards-and-wards | N PLACED_TRAP_TRIGGER,WORLD_OBJECTS | туман, замкнені двері, павутина на сходах, ще 1 ефект | narrative | кілька зон + двері | D: `utility(SELF,[sheet(24,'hour'),askDm()])`; повністю — мульти-зона (L). Див. питання 1 | P/P/P | L |
| gust-of-wind | P ZONE_ROTATE | лінія від кастера, бонус — змінити напрям; 2 фт за 1 до кастера; розвіює гази | лінія, `move bonusAction 60` **зсуває**, не повертає | обертання навколо кастера; ціна руху до кастера; розвіювання | ZONE-ROTATE + ZONE-DISPERSE | P/P/F | M |
| hallow | P HALLOW_EXTRA | бар'єр типів + 1 дод. ефект зі списку (страх, опір, світло/темрява, тиша, без телепорту…) | barrier enter tags | вибір дод. ефекту; захист від charm/fear цих типів | CAST-VARIANT (варіанти = зонові тригери/light) + ZONE-NOTELEPORT | P/P/F | M |
| heat-metal | P EQUIPMENT_TARGETING | 2d8 вогнем + CON: провал — кинути предмет, інакше disadv атаки/перевірки | шкода + grantCast бонус | сейв-райдер (C); «кинути» | C: SAVE-RIDER; DISARM-1 | P/P/F | M |
| incendiary-cloud | P DRIFT_DIRECTION_CHOICE | хмара рухається 10 фт у напрямку **на вибір** | drift від кастера | вибір напрямку; розвіювання вітром | ZONE-DRIFT-CHOICE (+ZONE-DISPERSE) | P/F/F | S |
| jump | P JUMP_DISTANCE_APPROX | раз на хід стрибок 30 фт за 10 фт руху | speed +20, note «tripled» (2014) | † висоти/ям; рух сітки ≈ +20 | D: прибрати note 2014, вердикт | F/F/F | D |
| knock | N WORLD_OBJECTS | відімкнути замок/засув; Arcane Lock — пригнічено 10 хв | narrative | ефект на двері | D: `utility()`; DOOR-1 | P/P/F | M |
| levitate | P UNWILLING_TARGET | будь-яка істота; невільна — CON | лише союзник, hover+climb | невільна ціль | WILLING-SAVE (C) + для ворога `immobilized` (висота †) | P/F/F | S(C) |
| light | P WORLD_OBJECTS | предмет світить 20/20 | `emitLight` на носія | — | D: вердикт | F/F/F | D |
| mage-hand | P OBJECT_TERRAIN_MANIP | рука: відчинити незамкнене, подати/вилити | summonInline | † дрібні об'єкти | D: вердикт | F/F/F | D |
| magic-circle | P BARRIER_PROTECTIONS | типи: не входять; disadv атак по тих, хто всередині; імун. charm/fear; телепорт — CHA; реверс | barrier enter tags | захисти, телепорт, реверс | D: onEnter+onTurnStart `disadvantageForAttackers {vsCreatureTypes}` + `conditionImmunity [charm,fear]` 1 раунд; CAST-VARIANT (реверс = `blocks: exit`) + ZONE-NOTELEPORT | P/P/F | M |
| magnificent-mansion | N EXTRADIM_SPACE | позавимірний маєток | narrative | † позавимірний простір/відпочинок | D: `utility()` | F/F/F | D |
| mending | N OBJECT_TERRAIN_MANIP | лагодить предмет | narrative | міцності предметів немає | D: `utility()` + NARR | NARR | D |
| meteor-swarm | P MULTI_POINT_AREA | 4 сфери 40 фт, істота раз | одна сфера | багатоточкова площа | MULTI-AREA | P/P/F | M |
| move-earth | P OBJECT_TERRAIN_MANIP | змінює ґрунт за **10 хв**, істот не ловить | одразу 12 клітинок difficult (баг) | бойового наслідку нема; † підготовка мапи | D: `utility(…, [askDm()])` | F/F/F | D |
| passwall | N OBJECT_TERRAIN_MANIP | прохід 5×8×20 крізь стіну на 1 год | narrative | зняти ребра/стіни на час | D: `utility()`; TERRAIN-CARVE | P/P/F | M |
| plane-shift | P PLANE_SHIFT_BANISH | 5.2: лише подорож до 9 бажаючих (вигнання з 2014 немає) | note+worldTravel | ключ застарів | D: вердикт | F/F/F | D |
| prismatic-wall | N BARRIER_ZONE,LAYERED_BARRIER | непрозора стіна/сфера; осліплення в 20 фт; 7 шарів із сейвами; шари руйнуються | **сміття конвертера**: 1 ворог, CON 12d6 lightning | усе | D: зона-лінія 90 / кільце, `blocksSight`, `side enemies`, onEnter DEX half 12d6 fire (1 шар); PRISM | P/P/F | L |
| private-sanctum | P BARRIER_ZONE | куб 5–100: звук, зір крізь межу, дивінації, **без телепорту**, без планових подорожей | utility sheet 24 год | заборона телепорту; зір | D: зона куб, `blocksSight` (наближення, † дивінації); ZONE-NOTELEPORT | P/F/F | S |
| reverse-gravity | P FORCED_MOVEMENT_VERTICAL | падіння вгору (стеля — шкода), висять; кінець — падіння вниз | 5d6 + `restrained` (дає adv атакувальникам — не канон) | † висоти | D: `inputDice` «стеля /10 фт», `immobilized` замість restrained, грант `effectExpired` → падіння d6/10 фт (10d6) | F/F/F | D |
| rope-trick | N EXTRADIM_SPACE | схованка на 8, атаки не проходять | narrative | † позавимірний простір | D: `utility()` (опц. POCKET-1 для втечі посеред бою) | F/F/F | D |
| secret-chest | N EXTRADIM_SPACE | скриня на Ефірному плані | narrative | † інвентар | D: `utility()` | F/F/F | D |
| stinking-cloud | P ZONE_TURNSTART_ACTION_DENIAL | старт ходу: CON або без дії/бонусу цей хід | зона з `skip_action`/`no_bonus_action` | **баг рушія** (§0): заборона діє на наступний хід | TURNSTART-SKIP | P/F/F | S |
| stone-shape | N OBJECT_TERRAIN_MANIP | прохід крізь стіну 5 фт; запечатати двері | narrative | ребра/двері | D: `utility()`; TERRAIN-CARVE + DOOR-1 | P/P/F | M |
| storm-of-vengeance | P ZONE_LATE_TERRAIN,ZONE_PICK_TARGETS | раунд 3: 6 блискавок по **обраних**; з раунду 5: difficult+obscured, без дальніх атак зброєю | onRound 3 б'є всіх (і союзників) | вибір 6 цілей; пізній терен; заборона пострілів | ZONE-PHASE + ZONE-PICK + D20-MISSILE | P/P/F | M |
| symbol | P TRAP_AREA_BLAST,SYMBOL_VARIANTS | 6 варіантів; після спрацювання сфера 60 фт на 10 хв (вхід/кінець ходу) | одноразова пастка, лише Death, лише тому, хто ввійшов | сфера+таймер; варіанти | TRAP-ARM + CAST-VARIANT | P/P/F | M |
| telekinesis | P OBJECT_TERRAIN_MANIP | STR → зсув 30 + restrained до кінця наступного ходу; повтор Magic-дією; вирвати предмет | push toCell 30 | restrained, повтор; вирвати предмет | D: `applyCondition restrained 2` + `grantCast action` (як heat-metal); DISARM-1 | P/P/F | M |
| tiny-hut | P BARRIER_SPELL_BLOCK | заклинання ≤3 не проходять; непрозорий ззовні | barrier enemies | блок заклинань | ZONE-SPELLBLOCK; односторонній зір — дрібниця (ритуал відпочинку) | P/F/F | S |
| tree-stride | P TERRAIN_OBJECT_TARGET | раз на хід, 5+5 фт руху: з дерева в дерево ≤500 фт, 1 хв | один teleportSelf при касті | повтор за рух; дерева † (мап-арт) | GRANT-MOVE-COST | P/F/F | S |
| true-polymorph | P OBJECT_TARGETING | істота→істота / істота→об'єкт / об'єкт→істота CR≤9 | лише істота→істота | істота→об'єкт; призов за CR (C) | D: chooseOne [transform, `petrified`-наближення]; C: SUMMON-PICK-CR | P/P/F | M(C) |
| tsunami | P WALL_OBSTACLE,ZONE_DAMAGE_DECAY | стіна несе істот 50 фт/хід; шкода 5d10, −1d10 за раунд; Athletics, щоб рухатись | лінія з drift, onEnter 5d10 без спаду | перенесення; спад; Athletics-вихід | ZONE-CARRY + ZONE-DECAY + barrier з test разом із move | P/P/F | M |
| wall-of-ice | P WALL_DESTROYED_ZONE | панелі або купол/сфера; зруйнована секція → холодне повітря (CON half 5d6) | лінія + сегменти | залишок після руйнування; вибір форми | SEGMENT-REMNANT + CAST-VARIANT | P/P/F | M |
| web | P ENVIRONMENT_INTERACTION | вогонь спалює павутину (2d4) | зона difficult, restrained `escapeDc` | горіння | ZONE-BURN | P/F/F | S |
| wind-wall | P WALL_OBSTACLE | звичайні снаряди промахуються; гази не проходять | difficult (не канон) + `blocksFire` (блокує все, зокрема заклинання) | вибір «лише снаряди» | D: прибрати difficult/blocksFire, зона-лінія `blocksMissiles {groups:['ammunition','thrown']}`; D20-MISSILE | P/F/F | S |

## 2. Можливості

| ID | розмір | що саме (де в рушії, що перевикористати) | рядки |
|---|---|---|---|
| TURNSTART-SKIP | S | Баг: у `resetTurnFlags` (`turn/turn-start.ts:411`) брати маркери `skip_action`/`no_bonus_action` також з ефектів, доданих у цьому ж `turnStart` (зона `:323`), і ставити їм `expireAtTurnEnd`. | stinking-cloud (+ guards-and-wards) |
| ZONE-NOTELEPORT | S | `zone.blocksTeleport: { dir: 'in'\|'out'\|'both', save?: ability, who? }`; перевірка в `teleportSelf`, `push teleport`, `leaveMap` (вихід) за клітинками зони (як `barrierBlocks`, `zone-barrier.ts:216`). | forbiddance, private-sanctum, hallow, forcecage, magic-circle |
| ZONE-SPELLBLOCK | S | `zone.blocksSpells: { maxLevel? }`; лінія кастер→ціль/центр через межу зони — узагальнити `missileBlockedBy` (`zone-missile.ts`) і викликати в `resolveRaw`/`spell/targeting`. | tiny-hut, forcecage |
| D20-MISSILE | S | Викликати `missileBlockedBy` у d20-атаці дальньою зброєю (група з властивостей `ammunition`/`thrown`); зараз лише WFRP (`systems/wfrp/.../ranged.ts:314`). | wind-wall, storm-of-vengeance |
| ZONE-DISPERSE | S | Мап-ефект `disperseZones { tag: 'gas' }` (дозволений у `chooseOne`, як `setWeather`) + `zone.gas: true` для хмар; знімає клітинки зон-газів у шаблоні; для gust — зі старту зони. | create-or-destroy-water, gust-of-wind, incendiary-cloud (+ fog-cloud, stinking, cloudkill поза групою) |
| ZONE-DRIFT-CHOICE | S | `move.by: 'drift'` + `steer: true`: кастер раз у свій хід безкоштовно задає напрямок через наявну `zone-move` (`mutations/zone-move`), `driftTarget` бере збережений напрямок замість «від кастера». | incendiary-cloud |
| ZONE-BURN | S | `zone.burnsOn: ['fire']`: каст/шкода вогнем шаблоном по клітинках зони знімає ці клітинки + 2d4 вогнем тим, хто там (наближення «горить 1 раунд»). | web (+ guards-and-wards) |
| FALL-1 | S | Тег `dealDamage.fall: true` + прапорець `noFallDamage` (читає `deal-damage`), feather-fall — реакція, що дає прапорець до 5 союзникам на 10 раундів. | feather-fall, reverse-gravity |
| GRANT-MOVE-COST | S | `grantCast.cost: 'movement'` (+`feet`, раз на хід): витрата руху замість дії; `uses` за хід. | tree-stride |
| ZONE-PHASE | S | Запис `onRound` може додати `terrain`/`blocksMissiles` зоні з цього раунду (переписати `zone.terrain` у `zone-schedule.ts`). | storm-of-vengeance |
| ZONE-DECAY | S | `trigger.dicePerRound: -1` — кубики шкоди тригера зменшуються з кожним раундом від `castRound`. | tsunami |
| SEGMENT-REMNANT | S | `segment.onDestroyed: ZoneTrigger` — `applySegmentDamage` при знищенні малює зону на клітинках сегмента до кінця заклинання. | wall-of-ice |
| CAST-VARIANT | M | Варіант `chooseOne` зі spell-only частиною: `{ kind: 'castVariant', label, zone?, createTerrain?, shape?, size? }`; `expandChosen` підміняє `targeting.zone`/шаблон; прев'ю клієнта з урахуванням варіанта. Також тип шкоди на вибір (CHOICE_AT_CAST — спільне з A/C). | control-water, forcecage, glyph, hallow, magic-circle, symbol, wall-of-ice (+ prismatic-wall форма) |
| DOOR-1 | M | Мап-ефект `door { op: 'open'\|'unlock'\|'lock', magical? }` на двері в межах дальності (прицілювання клітинкою біля ребра); пише `mapState.doors` через логіку `map-door-toggle`; `magical` lock знімає лише `unlock`-ефект/ДМ. | knock, arcane-lock, stone-shape (+ guards-and-wards) |
| TERRAIN-CARVE | M | Мап-ефект `carve { edges\|cells, maxFeet, rounds? }`: знімає ребра (`removedEdges`) або клітинки/сегменти спел-стін, з поверненням на кінці (`untilRound`). | passwall, stone-shape, disintegrate |
| MULTI-AREA | M | `template.points: n` (+`contiguous?`): N центрів, об'єднання клітинок, істота раз; мульти-приціл на клієнті. | fire-storm, meteor-swarm |
| ZONE-ROTATE | M | Лінія-зона, прив'язана до кастера (рухається з ним), `move.rotate: true` перебудовує лінію від кастера до нового прицілу; `costToward: 'caster'` у вартості шляху. | gust-of-wind |
| ZONE-CARRY | M | `move.carry: true`: drift/рух зони переносить істот усередині (порядок із `onRound` у `zone-schedule.ts`), один ключ влучання на раунд для onRound/onEnter; дозволити `barrier.test` разом із `move` (Athletics-вихід). | tsunami |
| TRAP-ARM | M | Прихована пастка з `arm { radiusFeet, rounds?, oneShot? }`: перше спрацювання перемальовує зону радіусом від центру, б'є всіх усередині, запускає таймер; далі звичайні onEnter/onTurnEnd. | glyph-of-warding, symbol |
| BARRIER-ANCHOR | M | `barrier` (+`exceptTags`) на `anchoredZone`; рух кастера, що протягне істоту крізь межу, завершує заклинання. | antilife-shell |
| ZONE-PICK | M | Запис `onRound` з `pick { maxTargets }` → на хід кастера видається вільний `grantCast` із цим тригером (area, 6 цілей). | storm-of-vengeance |
| DISARM-1 | M | Ефект `disarm` (знімає основну зброю в бою через логіку `swap-gear`), для сейв-райдера/«вирвати предмет». | heat-metal, telekinesis |
| POCKET-1 | M (опц.) | `leaveMap mode: 'pocket'` — поза мапою без пропуску ходу, вихід дією на клітинку біля якоря. Потрібно лише, якщо власник не приймає †. | rope-trick, demiplane, magnificent-mansion |
| STORED-SPELL | L | Збережене заклинання (рівень, ціль = той, хто спрацював / власник) як тригер пастки або гранту з умовою; виживає між боями через `sheetEffects`. | contingency, glyph-of-warding |
| PRISM | L | Багатошарова стіна: 7 тригерів із власним сейвом при перетині, друга зона (осліплення в 20 фт), руйнування шарів за типом/порогом шкоди. | prismatic-wall |

**Для групи C:** WILLING-SAVE (союзник без сейву; levitate), SAVE-RIDER (шкода без сейву + сейв на райдер; heat-metal), `saveModeIf: 'autoFail'` (blight), `count` призову формулою/без стелі 4 (animate-objects), апкаст-варіанти призову (create-undead), SUMMON-PICK-CR (true-polymorph), `lethalAtZero` (disintegrate).

## 3. Баги даних і знахідки поза метрикою

- **prismatic-wall** без override: дані з конвертера — одна ворожа ціль, CON half 12d6 lightning. Повністю хибні.
- **`narrative()` → NONE** для 15 рядків (§0): навіть чесний вердикт не підніметься без переходу на `utility()`.
- **divine-word**: одна ціль замість «кожна обрана істота в 30 фт».
- **wind-wall**: difficult terrain (не канон) і `blocksFire` (блокує й заклинання, і валуни).
- **move-earth**: миттєві 12 клітинок difficult (канон — 10 хв, істот не зачіпає); `side: enemy, maxTargets: 1`.
- **reverse-gravity**: `restrained` дає перевагу атакувальникам — канонічно ціль просто висить.
- **storm-of-vengeance**: раунд 3 б'є всіх під хмарою, зокрема союзників (канон — 6 обраних).
- **tsunami**: onEnter 5d10 без спаду й без половини; drift знову тригерить вхід.
- **gust-of-wind**: `move bonusAction 60` пересуває лінію, а не повертає її від кастера.
- **animate-dead**: `upcastEvery: 1` (+1 істота/рівень), канон +2. **animate-objects**: стати й `count: 4` схожі на 2014 — звірити з Animated Object 5.2.
- **feather-fall**: `mark` 1 раунд (канон 1 хв). **jump**: note «Jump distance is tripled» — текст 2014.
- **forcecage**: розмір 20 і для ящика (канон 10). **antilife-shell**: note каже «stays where cast» — канон рухається з кастером.
- **Рушій**: TURNSTART-SKIP (§0) зачіпає будь-яку зону з `skip_action` на старті ходу, не лише stinking-cloud.

## 4. Підсумок групи (61)

| сценарій | FULL | PARTIAL | NONE | NARR |
|---|---|---|---|---|
| зараз | 0 | 43 | 18 | 0 |
| (а) лише D | 20 | 38 | 0 | 3 |
| (б) + S (вкл. 3 S групи C) | 33 | 25 | 0 | 3 |
| (в) + усі M/L | **57** | 1 (guards-and-wards) | 0 | 3 |

Найвигідніші: D-правки (+20 FULL, −18 NONE); S-набір (TURNSTART-SKIP, ZONE-NOTELEPORT, ZONE-SPELLBLOCK, D20-MISSILE, ZONE-DISPERSE, FALL-1, ZONE-BURN, ZONE-DRIFT-CHOICE, GRANT-MOVE-COST) +13; з M — CAST-VARIANT (7 рядків), DOOR-1 (3), TERRAIN-CARVE (3), TRAP-ARM (2), MULTI-AREA (2).

## 5. Питання до власника

1. **Укріплення = підготовка мапи?** guards-and-wards (каст 1 год, 24 год) — туман, павутина, замкнені двері вже є як фічі карти, які ДМ ставить у setup. Рахувати utility FULL? **Рекомендація: так** лише для guards-and-wards (+1 FULL у (а)); для arcane-lock/knock — ні, вони кастуються й у бою → DOOR-1.
2. **† для позавимірних просторів і подорожей** (rope-trick, demiplane, mansion, astral-projection, plane-shift, gate) за прецедентом teleportation-circle / word-of-recall? **Так** (POCKET-1 лишити в хвостах).
3. **NARR** для create-food-and-water, elementalism, mending (прецедент purify / druidcraft / prestidigitation)? **Так.** Інші 12 NARR у групу B не входять.
4. **† висоти/падіння** (reverse-gravity, jump, levitate, feather-fall), як уже для `fly` FULL? **Так**, але FALL-1 (S) усе ж зробити, бо reverse-gravity тепер дасть шкоду від падіння.
5. **Предмети в руках** (heat-metal «кинути», telekinesis «вирвати»): DISARM-1 (M) чи наближення «провал → disadvantage»? **DISARM-1**: без нього обидва рядки чесно PARTIAL.
6. **Трупи/об'єкти як ціль** (animate-dead, create-undead, animate-objects, blight-рослина) — як матеріальний компонент, не перевіряється рушієм? **Так.**
