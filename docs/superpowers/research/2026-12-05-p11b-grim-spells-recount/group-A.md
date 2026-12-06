# Ч11b — перерахунок групи A (призов, бар'єри за типом істоти, ручні NONE): 35 рядків

Дата: 2026-12-05, main `91ed7d118`. Код не змінювався. Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`.

## 0. Що перевірено в коді (стан після 11a-1/11a-2)

- **Валідатор пакета** (`scripts/templates/systems/wfrp/spells.ts`, `spells-grants.ts`). Тепер пропускає: `wfrpCleanse`, body-ефекти (`wfrpCrit/Corruption/Ailment`), ворожий грант (`hostileGrant`), `summon`/`chooseOne` (лише з `targeting: self`), `{cast}`-формули з `sl` (**лише всередині `grantAbility`**), `attribute` v2 (`endTest`, `lock`, `roundTest`, `moveTest`, `resist {when:'wounded'}`, `then`, `strength`, `ifState`, `breakOnDamage`; `lib/utils/spells/model/attribute-schema.ts`). Як і раніше **не пускає**: `teleportSelf`, `guard`, `grantAction`, `grantSpell`, `transform` поза `chooseOne`, будь-яку форму шаблону, крім `circle`, стани `unconscious`/`surprised` в `attribute`, рядок без ефекту й без `attribute` (тобто суто зону-бар'єр).
- **Бар'єр зони вже є в ядрі.** `targeting.zone.barrier { blocks: enter|exit|both, who: enemies|all|{tags} }` (`lib/utils/spells/model/schema.ts:164`, рушій — `lib/utils/battle/spell/zone-barrier.ts`). Теги читаються через `ruleSystemOf(rules).magic.targetHasTag`. **У WFRP тег лише один:** `targetHasTag: tag === 'undead' && isUndead` (`systems/wfrp/rules/magic/index.ts:112`). `CREATURE_TRAITS = swarm|fly|painless|undead` (`systems/wfrp/rules/trait-kinds.ts:53`). Немає `daemonic`, `bestial`, `construct`, `mutant`, `ethereal`, `unstable`. Юніти Grim: `creatureType` Beasts 19, Horrors 8 (демони серед них — лише `crimson-fiend`, `silken-fiend`, `veil-stalker`), Restless Dead 11.
- **Фільтр цілі** `filter.tags` / `excludeCreatureTypes` / `sizes` є (`lib/utils/spells/model/primitives.ts:18`, `lib/utils/battle/spell/target-filter.ts`). Фільтра на рівні окремого ефекту (шкода лише нежиті) у WFRP-касті немає. Ядрове `when { targetHasTag }` валідатор не пускає.
- **Призов** (`lib/utils/abilities/schema/effects.ts:630`): `unitId|group+tier`, `count` (ціле 1..10), `duration` (формула), `startCondition`, `endsWithCaster` (`summon/dismiss.ts`: закляття закінчується, коли кастер неактивний — це покриває і смерть, і Unconscious). Ставиться біля кастера. Формули/SL у `count` немає. Сторону вибрати не можна.
- **Немає ефекту `kill`** (є лише тригер `kill`). `guard {percent}` ділить уже **поглинуту** шкоду цілі (`lib/utils/battle/attack/process/guard.ts`, `hit.ts:96`), і лише в атаці. Warding Bond у SRD зроблено як `grantAbility` на `damageTaken` → `dealDamage grantSource`. `grantAction` WFRP не читає (немає жодного споживача `extraActions` у `systems/wfrp`). `invisible` у ядрі лише ховає жетон (`interaction/scene-marks.ts:59`) і дає d20-переваги (`attack/bonus-math.ts`). WFRP його не читає.
- **Що є в WFRP:** маркер `disarmed` (`systems/wfrp/rules/combat/disarm.ts`, `tables/schema.ts:57` `MARKER_KEYS`); верхова їзда (DM-перемикач `mounted`, `combat/mounted.ts`); `wfrpPassion frenzy`; `wfrpAttack.magical`; `wfrpWard.vs.magical`; opposed `systemTest` (`resolution.opposed`); `targetSize` для WFRP.
- **Вердикти.** `manual` дає NONE навіть з ручним вердиктом. Виняток — ручний NARRATIVE (`scripts/content/lib/classify.ts`, `finalVerdict`). Зона з `barrier` рахується як `otherMechanics` (`scripts/content/lib/load.ts:119`), тож рядок із самим бар'єром стає `structured`.

## 1. Рядки

Тип: **D** — лише дані (і вердикт), сьогодні; **E-x** — потрібна можливість із §2; **NARR** — наратив.

### 1.1 Призов (SM)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| night-mount | P `SM,MOUNT_RIDING` | Shadowsteed p255: верховий кінь; поза сонцем Dark Vision, Ethereal, Fear 1, Magical, Painless, Ward 9+; до світанку | Зараз призивається `plough-mare` без рис. Потрібен юніт `shadow-steed` у `units.json`: профіль коня + `sense darkvision`, `wfrpPsychology fear 1`, `wfrpCreature painless`, `wfrpWard 9`, атаки `magical`. Опис Grim сам викидає Ethereal («dark sight, fear and a ward»). Їзда — DM-перемикач `mounted` (є). Ride ±2 SL — `note` | D | F |
| pack-howl | P `SM` | Howl of the Wolf p228: білий вовк = Wolf + WS 45, WP 35, Bite +6, Frenzy, Magical, Size (Large); FB раундів | Юніт `white-wolf` (на основі `gaunt-wolf`, `wfrpPassion frenzy`, `wfrpSize large`, `wfrpAttack bite 6 magical`) | D | F |
| wild-ally | P `SM` | King of the Wild p227: дика тварина з таблиці звірів виконує накази FB **хвилин** | **Баг даних:** `{formula:'fb*10'}` → `fb*6` (конвенція репо: 6 раундів = 1 хв). Вибір із 3 звірів через `chooseOne` — прийнятна таблиця | D | F |
| grave-rising | P `SM` | Raise Dead p258: 1+SL скелетів, Prone, до світанку, падають, якщо кастер помер або Unconscious; +1 за кожні +2 SL | `count` фіксовано (1). Потрібен `count` формулою `1+sl+floor(sl/2)` | E-SM2 | F |
| bone-binding | P `SM` | Reanimate p258: WPB+SL зомбі **або** скелетів, Prone; ще WPB+SL за кожні +2 SL | `count` формулою `wpb+sl` (кламп 10); `chooseOne` скелет/зомбі (`barrow-shambler` як зомбі) — D | E-SM2 | F |
| crawling-plague | P `SM` | Creeping Menace p257: **кожну ціль** одразу Engage-ить рій (щурі чи павуки); WPB раундів; дією — Charm Animal, щоб перенаправити; зникають наприкінці | D: `duration {formula:'wpb'}`, `chooseOne` з 2 роями. E: призов поруч із ворожою ціллю, а не біля кастера. Тест перенаправлення — `note` (рушій дає кастеру повний контроль, це м'якше за канон) | D + E-SM1 | F |
| herd-command | P `SM` | Beast Master p246: **наявний** звір (Bestial, Size ≤ Large) у WPB ярдах стає твоїм — б'ється за тебе WPB днів | Зараз призивається новий звір — це не канон. Потрібен контроль наявної істоти (зміна сторони на час) + тег `bestial` + `sizes.max large` | E-CTL1, E-TAG1 | F (без CTL1 — P) |
| rend-the-veil | N `SM` | Manifest Lesser Daemon p258: з'являється малий демон на WPB раундів; opposed Channelling/Cool: успіх — виконує одну команду й зникає, провал — атакує кастера | Призов, сторону якого визначає opposed-тест (провал → ворожа або нейтральна сторона). Одиниці: `crimson-fiend`/`silken-fiend` через `chooseOne`. «Одна команда» — `note` | E-SM3 | F |
| wild-shape | N `SM` | Beast Form p245: замінює Move, S, T, Ag, Dex на звіра, отримує його риси, перерахунок Wounds; не говорить і не кастує; рани переносяться; T хвилин | WFRP `transform` характеристик не міняє (STATUS Ч9b). Потрібна заміна 5 характеристик + атаки/риси з юніта + перерахунок Wounds + `noSpellcasting`, рани переносяться (не `revertAtZero`) | E-TF1 | F |

### 1.2 Бар'єри й теги (TB) та нежить/демони

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| quiet-circle | N `TB` | Sanctify p247: коло WPB ярдів, Undead не можуть увійти чи вийти; WP хвилин | Дані: `template circle` (range 0) + `zone {rounds:{formula:'wp*6'}, barrier:{blocks:'both', who:{tags:['undead']}}}`. Валідатор відхиляє рядок без ефекту й `attribute` | E-TB1 | F |
| eightfold-seal | N `TB` | Octagram p258: Daemonic не можуть увійти чи вийти; IntB ярдів; WP хвилин | Як quiet-circle + тег `daemonic` | E-TB1, E-TAG1 | F |
| sanctum-glow | N `TB` | Phâ's Protection p252: аура WPB ярдів, WPB раундів; Daemonic, Undead і мутанти не можуть увійти; хто всередині — Broken, поки не вийде; всередині не можна отримати Corruption | Бар'єр `enter` за тегами (TB1+TAG1) + тригери зони `onTurnStart` → Broken лише для тих самих тегів (зараз тригер фільтрує тільки `side`). Блок Corruption — `note`: порча в бою рідкісна; якщо вимагати — ще прапорець `noCorruption` для зони | E-TB1, E-TAG1, E-TB3 | F |
| threshold-line | N `NARR` | Portal's Threshold p223: лінія до 8 ярдів до світанку; Undead — Challenging Cool, щоб перетнути; Undead+Construct не можуть | **Ключ неправильний:** це бойовий бар'єр, не наратив. Бар'єр-лінія з тестом перетину + абсолютний бар'єр для `construct` | E-TB1, E-TB2, E-LINE1, E-TAG1 | F |
| purging-halo | N `TB` | Banishment p251: AoE WPB ярдів навколо себе; лише цілі з T < WP кастера; Daemonic/Undead отримують рису Unstable; хто вже Unstable — до 0 Wounds | Тег `daemonic`; гілка за порівнянням T цілі з WP кастера; риса `unstable` (p363: кінець раунду в Engage без Momentum проти ворога з Momentum → −2 Wounds; на 0 — знищено); «вже Unstable → 0 Wounds» | E-TAG1, E-CMP1, E-UNST1 | F |
| fiend-sunder | N `TB` | Daemonbane p252: 1 демон у WPB ярдах; Int < T < 2×Int → max Wounds навпіл до кінця бою; T < Int → вигнаний + 3 Blinded усім, хто дивиться, у WP ярдах | Тег `daemonic`; гілка за T цілі проти Int кастера; `maxHpBoost reduce 50%` як наслідок гілки (зараз лише райдер); знищення (EXEC1); засліплення — `burst` або `note` | E-TAG1, E-CMP1, E-EXEC1 | F |
| unmake-minor-fiend | N `SM` | Destroy Lesser Daemon p258: демон Size ≤ Average; opposed Easy (+4) Endurance проти касту; перемога — знищено, кастер +10 до однієї характеристики на WPB раундів | `resolution systemTest endurance easy opposed` (є); фільтр `tags daemonic` + `sizes.max medium`; знищення (EXEC1); самогрант +10 через `chooseOne` у ворожому закляті (зараз валідатор: `choice` лише на `self`) | E-TAG1, E-EXEC1, E-RIDER1 | F |
| spirit-whirl | P `MC,TB` | Purple Pall (B) p247: AoE WPB ярдів; **усім** +1 Broken; Undead — ще magic missile +8, ігнорує TB і AP | **Баг даних:** `filter.tags undead` звужує ціль до нежиті. Треба зняти фільтр, додати `attribute broken 1`, а шкоду обмежити тегом на рівні цілі | D + E-DMGTAG1 | F |
| howling-skull | P `TB` | Screaming Skull p259: лінія на WP ярдів крізь перешкоди; magic missile +5 лише по **не**-Undead; поранені — Challenging Psychology або Broken | `attribute resist {when:'wounded'}` уже є (11a-2), але тест там `cool`. Канонічний тест — Psychology: перевірити, чи є ключ `psychology` у `WFRP_TEST_KEYS`, інакше лишити `cool`. Бракує форми `line` (валідатор: лише `circle`) і виключення нежиті зі шкоди та станів | E-LINE1, E-DMGTAG1 | F |
| mercy-stroke | N `EXEC` | Swift Passing p247: дотик; ціль на 0 Wounds помирає; не може бути піднята як нежить | Ефект знищення з умовою «Wounds = 0» + фільтр цілі на 0 HP; «не піднімається» — маркер або `note` | E-EXEC1 | F |
| vigour-of-the-dead | N `EXA` | Vanhel's Call p259: IntB Undead-цілей отримують вільний Move **або** Action одразу при касті; +IntB цілей за кожні +2 SL | `filter.tags undead` (є); `maxTargets {formula:'intb*(1+floor(sl/2))'}` (`sl` поза грантом — CASTSL1); вільна дія **поза своїм ходом**: WFRP не читає `grantAction`, і рушій не дає діяти поза чергою. Дія на наступному ході — лише P | E-CASTSL1, E-VC1 | F (без VC1 — P) |

### 1.3 Переміщення, невидимість, захист

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| short-step | N `—` | Teleport p245: телепорт на WPB+SL ярдів крізь перешкоди | `teleportSelf` (є в ядрі) у валідаторі + `feet` формулою `(wpb+sl)*3` | E-DT1, E-CASTSL1 | F |
| dark-door | N `DT,MC` | Shadowstep p255: телепорт на WP ярдів; вороги, що були в Engage, отримують Surprised | `teleportSelf feet {formula:'wp*3'}` + Surprised для ворогів, суміжних до кастера **до** стрибка (валідатор: `surprised` заборонено, support + `attribute` не змішуються) | E-DT1 | F |
| burrow-pool | N `DT` | Earthpool p250: зникає під землею, на початку наступного раунду з'являється в межах WP ярдів; хто під виходом — відкинутий на 1 ярд і Prone | Відкладений вихід: `leaveMap` на 1 раунд (є з Ч8b: `settleReturns`) + вибір клітинки повернення + Prone/відштовхування для зайнятої клітинки. Лише DT1 — миттєвий телепорт, це P | E-DT1, E-DT2 | F (DT1 сам — P) |
| cloak-of-nothing | N `INV` | Shroud of Invisibility p255: ціль дотиком невидима для звичайних чуттів WPB раундів; Second Sight — opposed Perception; кінчається на шумі чи атаці | WFRP-невидимість: жетон схований (ядро вже робить для стану `invisible`), атаки й ворожі закляття проти носія — Disadvantage або неможливі, `breakOn: attack`; Second Sight — `note` | E-INV1 | F |
| shouldered-pain | N `RDR` | Martyr p226: уся шкода цілі йде кастеру; кастер поглинає з TB+FB | Перенаправлення **до** поглинання (кастер soak-ить своїм TB + FB + AP). Зараз `guard` ділить уже поглинуту шкоду цілі, лише для атак і не через валідатор. Альтернатива SRD (грант `damageTaken` → `dealDamage grantSource`) теж іде після soak | E-RDR1 | F |
| shame-ward-boon | N `NARR` | Blessing of Protection p221: 6 раундів; ворог, щоб атакувати ціль, — Average (+2) Cool; провал — інша ціль чи дія | **Ключ неправильний:** це бойовий механізм (як Sanctuary). Аналога в рушії немає (мітка `sanctuary` у SRD ніхто не читає). Overcast благословень — E-E з 11a | E-AG1 | F |
| shaft-turning | N `MC` | Arrow Shield p243: AoE WPB ярдів навколо себе, WPB раундів; снаряди з органікою (стріли, болти) знищуються при вході в зону; метал і кулі — ні | **Ключ неправильний** (MC). Зона, що анулює дальні атаки групи `bow`/`crossbow` (і `sling`, якщо треба), коли ціль у зоні або лінія пострілу її перетинає | E-AS1 | F |

### 1.4 Решта ручних

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| slip-grip | N `NARR` | Drop p244: WP ярдів, 1 ціль; Challenging Dexterity, інакше кидає предмет; кожні +2 SL дають −1 SL тесту | **Ключ неправильний:** це бойове роззброєння. Дані: `targeting enemy`, `resolution systemTest dex challenging`. Бракує наслідку «маркер `disarmed`» (маркер уже є: `combat/disarm.ts`) і штрафу −1 SL за +2 SL | E-DIS1 | F |
| acid-veins | N `NC,DUR` | Corrosive Blood (заклинання) p243: риса Corrosive Blood (p357: щоразу, коли поранений, усі в Engage — 1d10, один кидок) на TB раундів **або** на TB годин: паразити гинуть, Blood Rot вичищається | `chooseOne`: грант риси `corrosiveBlood` (нова) / утилітарне `wfrpAilment cure disease` (є з 11a-2, але не як опція `chooseOne`) | E-CB1 | F |
| fickle-omen | N `FP-SHARE` | Fate's Fickle Fingers p249: союзники в IB ярдах (крім магів Heavens) складають Fortune у спільний пул на WPB раундів; потім ділиш порівну | Спільний пул Fortune (рахунок пулу на ефекті, витрата тестом будь-якого учасника, перерозподіл наприкінці) | E-FP1 | F |
| ill-starred-mark | N `FP-REROLL` | Starcrossed p249: IB раундів; кастер витрачає свої Fortune, щоб змусити ціль перекинути тест | Ворожий грант + реакція кастера на тест цілі (витратити Fortune кастера → перекидання). `wfrpReroll` є лише на власні провали | E-FP2 | F |
| steadfast-ranks | N `TT` | Inspiring p224: союзники у FB ярдах отримують талант Drilled на FB раундів (вільний Disengage від ворога, з яким ти в Engage; передача Momentum) | D сьогодні: грант із `note` «Drilled» → P. Для F — талант `drilled` (`TALENT_KINDS` = 3 таланти; Grim-талант `formation-drill` теж без механіки, спільно з 11c) | D → P; E-DR1 | F |
| fickle-gift | N `CHOICE` | Boon of Tzeentch p260: на IntB **днів** вибрати будь-яке закляття, кастувати як вивчене, не записувати; Miscast стирає | `grantSpell` (ядро, бій) через валідатор — лише в межах бою. Канонічне використання — до бою, на дні: потрібен тимчасовий грант закляття на аркуші (`sheetEffect` → список заклинань) і стирання на Miscast | E-GS1 (P); E-GS2 (F) | P (F з GS2) |
| honest-tongue | N `NARR` | Truth Will Out p229: одне питання, правдива відповідь; opposed Cool | Соціальний допит поза боєм | NARR | NARR |
| truth-bind | N `NARR` | Shackles of Truth p229 (текст в екстракті обрізано; Grim: брехун у FB ярдах — Entangled на FB раундів, хибне звинувачення карає кастера) | Спрацьовує від брехні, яку оцінює ДМ, — допит, не бій | NARR | NARR |

## 2. Можливості рушія

Розмір: S ≤ 1 день, M — 2–3 дні, L — більше. «Закриває» — рядки, які стають FULL лише за умови цієї можливості (разом з іншими, вказаними в §1).

| id | закриває | що є сьогодні | мінімальний дизайн | розмір |
|---|---|---|---|---|
| **TAG-1** теги WFRP | herd-command, eightfold-seal, sanctum-glow, threshold-line, purging-halo, fiend-sunder, unmake-minor-fiend (7, завжди разом з іншими) | `targetHasTag` лише `undead` (`systems/wfrp/rules/magic/index.ts:112`); `CREATURE_TRAITS` (`trait-kinds.ts:53`) | Додати до `CREATURE_TRAITS`: `daemonic`, `bestial`, `construct`, `mutant`, `unstable`, `ethereal`. `targetHasTag(p, tag)` = `hasCreatureTrait(p, tag)`. Розставити риси в `units.json` (3 фієнди, звірі, конструкти). Для юнітів Beasts — fallback за `creatureType` | S |
| **TB-1** заклинання-бар'єр | quiet-circle (+3 з тегами) | `zone.barrier` + `zone-barrier.ts` (ядро); валідатор вимагає ефект або `attribute` | Валідатор: `targeting.zone.barrier` рахується як механіка (як `murk-bank`), `template` з `range: 0` = «You/Touch», сторона `all`. Перевірити, що WFRP-каст створює зону, коли в зоні немає цілей | S |
| **TB-2** тест на перетин бар'єра | threshold-line | `barrier.who`, `blocks` | `barrier.test { test, difficulty }`: при кроці через межу мовер кидає тест системи (`wfrpResistTest`); провал — крок заблоковано. Тест робиться при русі, як `moveTest` | S–M |
| **TB-3** фільтр тригера зони за тегом | sanctum-glow | Тригери фільтруються лише `side` | `ZoneTrigger.who?: {tags}`: та сама перевірка `hasTag`, що в бар'єрі | S |
| **LINE-1** лінія в Grim | howling-skull, threshold-line | `TEMPLATE_SHAPES` має `line`; валідатор: лише `circle` | Дозволити `line` (довжина формулою `wp*3` фт); для threshold-line — лінія із зоною | S |
| **DMGTAG-1** шкода й стани лише для тегу | spirit-whirl, howling-skull | `filter` на ціль усього закляття | `casting.magic.only { tags? , excludeTags? }` — фільтр для `dealDamage` і `attribute` на рівні цілі в `wfrpSpellPower`/`attribute.ts`; решта ефектів (Broken у spirit-whirl) іде всім | S |
| **EXEC-1** знищення | mercy-stroke, fiend-sunder, unmake-minor-fiend | ефекту `kill` немає | Системний ефект `wfrpSlay { ifZeroWounds?: true, noRaise?: true }`: ставить мертвого (той самий шлях, що смерть від шкоди), без Ward і soak | S |
| **CMP-1** гілка за порівнянням характеристик | fiend-sunder, purging-halo | `when` у ядрі є, але не у валідаторі WFRP | `casting.magic.branch { compare: { target: 't', caster: 'int'\|'wp', mul? }, below: [...], between?: [...] }` або ядрова умова `targetStatVsCaster` + `when` у валідаторі. Гілки — `wfrpSlay`, `maxHpBoost reduce` | M |
| **UNST-1** риса Unstable | purging-halo | Momentum у `combat/momentum.ts` | Риса `unstable`: у кінці раунду, якщо в Engage з ворогом із Momentum і без власного → −2 Wounds, на 0 — знищено. Грант на ворогів (hostile grant уже дозволено) | M |
| **RIDER-1** самогрант у ворожому закляті | unmake-minor-fiend | `choice`/`grant` лише на `self`, коли ціль — ворог | Ефект з `target: 'self'` + `onSuccess: true` (після виграного opposed-тесту), `chooseOne` з 10 грантами +10 до характеристики | S |
| **CASTSL-1** `sl` у формулах верхнього рівня | short-step, grave-rising, bone-binding, vigour-of-the-dead | `{cast}` з `sl` лише в `grantAbility` (`spells-grants.ts` `castValueIssues`) | Дозволити `{cast}` у `teleportSelf.feet`, `summon.count`, `targeting.maxTargets`; рахувати при касті від кастера + SL, клемпити до меж схеми | S |
| **DT-1** телепорт у Grim | short-step, dark-door (+burrow-pool частково) | `teleportSelf` з Ч8b (ядро) | Валідатор: `teleportSelf` як support на `self`, `feet` формулою (через CASTSL-1). Для dark-door: дозволити `surprised` в `attribute` для `template` навколо кастера (range 0, 1 ярд) і зняти заборону «support + attribute» для цієї пари. Порядок: стани → стрибок | S |
| **DT-2** відкладений вихід | burrow-pool | `leaveMap` + `settleReturns` (Ч8b) | `leaveMap { rounds: 1, returnAt: 'chosen', range }`; на поверненні — Prone і відштовхування на 1 ярд для того, хто стоїть у клітинці | M |
| **SM-1** призов біля ворожої цілі | crawling-plague | призов біля кастера, валідатор: лише `self` | `summon.at: 'target'` + `perTarget: true` (по рою на кожну ціль, ставиться в Engage), `targeting enemy` для `summon` | S–M |
| **SM-2** кількість формулою | grave-rising, bone-binding | `count` 1..10 ціле | `count: number \| {cast}` (через CASTSL-1), клемп 1..10 | S |
| **SM-3** сторона за тестом | rend-the-veil | сторона = кастер | `summon.allegiance { opposed: { test, vs: 'cool' } , onFail: 'hostile' }`: провал → призваний на стороні ворогів (або «нейтральний, атакує кастера») | M |
| **CTL-1** контроль наявної істоти | herd-command | `charm` лише забороняє атакувати чарівника (`abilities.md:178`) | Ефект `dominate { duration }`: тимчасова зміна `side`/`controlledBy` із поверненням наприкінці; фільтр `tags bestial` + `sizes.max large` | M |
| **TF-1** WFRP transform | wild-shape | `transform` є, WFRP характеристик не міняє | При `transform` у WFRP замінити M, S, T, Ag, Dex на юніт, взяти риси й атаки юніта, перерахувати Wounds (поточні втрачені переносяться в обидва боки), `noSpellcasting`; `revertAtZero` не використовувати | L |
| **INV-1** невидимість WFRP | cloak-of-nothing | стан ядра `invisible` ховає жетон | Грант `applyCondition invisible` у WFRP: атаки проти носія — Disadvantage (або заборона цілити, як у Blinded-логіці), ворожі закляття не можуть цілити, `breakOn: attack` (кінець ефекту після атаки чи касту носія) | M |
| **RDR-1** Martyr | shouldered-pain | `guard` (після soak, лише атака) | `guard.mode: 'preSoak'` + `soakBonus {formula:'fb'}`: сира шкода йде гвардійцю, той soak-ить своїм TB+бонус+AP; працює і для шкоди від заклинань. Валідатор пускає `guard` на `ally` | S–M |
| **AG-1** тест, щоб атакувати | shame-ward-boon | немає (мітку `sanctuary` ніхто не читає) | Грант `wfrpAttackGate { test: 'cool', difficulty: 'average' }`: при оголошенні атаки чи ворожого закляття на носія атакувальник кидає тест; провал — дію не витрачено, треба вибрати іншу ціль | M |
| **DR-1** талант Drilled | steadfast-ranks (+ talent `formation-drill` в 11c) | `TALENT_KINDS` = 3 таланти | `drilled`: Disengage союзника від ворога, з яким носій у Engage, — без тесту чи штрафу; дія «передати Momentum» суміжному союзнику з Drilled | M |
| **FP-1** спільний пул Fortune | fickle-omen | `fortuneTemp` на учасника | Ефект-пул на кастері: учасники в зоні складають Fortune; витрата будь-ким із пулу; наприкінці — перерозподіл | M |
| **FP-2** вимушене перекидання | ill-starred-mark | `wfrpReroll` (власні провали) | Ворожий грант-мітка; коли мічений проходить тест, кастер може витратити Fortune → перекидання (авто, якщо Fortune > 0, або промпт) | M–L |
| **AS-1** знищення снарядів | shaft-turning | групи зброї в `ATTACK_SLOT` (`bow`) | Прапорець зони `blocksMissiles { groups: ['bow','crossbow'] }`; дальня атака цієї групи, чия ціль у зоні або чия лінія перетинає зону, — без шкоди | M |
| **CB-1** Corrosive Blood | acid-veins | `thorns` (ядро) б'є атакувальника | Риса `wfrpCreature corrosiveBlood`: на кожне поранення носія — 1d10 (один кидок) усім, хто з ним в Engage; `chooseOne` дозволяє body-опцію (`wfrpAilment cure`) | S–M |
| **DIS-1** роззброєння | slip-grip | маркер `disarmed` (`combat/disarm.ts`) | Наслідок провалу `systemTest`: `{ marker: 'disarmed' }` (до підбору предмета або ручного зняття) + `resolution.slPenaltyPer: 2` (−1 SL тесту за кожні +2 SL касту) | S |
| **VC-1** дія поза чергою | vigour-of-the-dead | `grantAction` (WFRP не читає) | WFRP читає `grantAction { only: move\|action, free, now: true }`: цілі отримують вікно «дія зараз» поза чергою (як реакція); вибір move/action один на всіх | M |
| **GS-1 / GS-2** позичене закляття | fickle-gift | `grantSpell` (бій) | GS-1 (S): валідатор + WFRP-каст наданого закляття → P. GS-2 (L): тимчасове закляття на аркуші на IntB днів, стирання на Miscast → F | S / L |

## 3. Підсумок

Зараз у групі: FULL 0 / PARTIAL 9 / NONE 26 / NARR 0.

- **Лише дані сьогодні → FULL: 3** (night-mount — новий юніт `shadow-steed`; pack-howl — новий юніт `white-wolf`; wild-ally — `fb*6` + вердикт).
- **Лише дані → PARTIAL: 1** (steadfast-ranks — грант `note`; manual → native).
- **→ NARRATIVE: 2** (honest-tongue, truth-bind). Ще 3 рядки з ключем NARR — **не** наратив: slip-grip (роззброєння), shame-ward-boon (тест, щоб атакувати), threshold-line (бар'єр).
- **Дешевий пакет (лише S): +12 FULL** — TAG-1, TB-1, TB-3, LINE-1, DMGTAG-1, EXEC-1, RIDER-1, CASTSL-1, DT-1, SM-2, DIS-1 закривають quiet-circle, eightfold-seal, sanctum-glow, spirit-whirl, howling-skull, mercy-stroke, unmake-minor-fiend, short-step, dark-door, grave-rising, bone-binding, slip-grip.
- **S–M: +4 FULL** — SM-1 (crawling-plague), RDR-1 (shouldered-pain), CB-1 (acid-veins), TB-2 (threshold-line).
- **M: +11 FULL** — CMP-1 (fiend-sunder), CMP-1 + UNST-1 (purging-halo), CTL-1 (herd-command), DT-2 (burrow-pool), SM-3 (rend-the-veil), INV-1 (cloak-of-nothing), VC-1 (vigour-of-the-dead), AG-1 (shame-ward-boon), DR-1 (steadfast-ranks), FP-1 (fickle-omen), AS-1 (shaft-turning).
- **M–L / L: +2 FULL** — FP-2 (ill-starred-mark), TF-1 (wild-shape).
- **Лишаються не FULL:** fickle-gift — P з GS-1 (F лише з GS-2, L); honest-tongue і truth-bind — NARR.

| сценарій | FULL | PARTIAL | NONE | NARR |
|---|---|---|---|---|
| зараз | 0 | 9 | 26 | 0 |
| лише дані | 3 | 7 | 23 | 2 |
| + S | 15 | 3 | 15 | 2 |
| + S–M | 19 | 2 | 12 | 2 |
| + M | 30 | 0 | 3 | 2 |
| усе (з GS-1) | 32 | 1 | 0 | 2 |

Пояснення до таблиці:

- PARTIAL у «+S»: herd-command (поки немає CTL-1), crawling-plague (поки немає SM-1) і steadfast-ranks.
- NONE у «+M»: ill-starred-mark, wild-shape і fickle-gift.

**Ризики й примітки:**

1. У `verdicts.json` треба виправити ключі: shaft-turning (`MC` → бар'єр снарядів), slip-grip, shame-ward-boon, threshold-line (`NARR` → механіка). Інакше відповідні вердикти неточні.
2. Нові юніти (`shadow-steed`, `white-wolf`) і нові риси в `units.json` зачіпають покриття юнітів. Юніти — окремий епік.
3. vigour-of-the-dead, burrow-pool, herd-command мають дешевший P-варіант: дія на наступному ході, миттєвий телепорт, призов замість контролю. Якщо бюджет 11b не дозволяє M, ці три лишаються P, а не N.
4. howling-skull: перевірити ключ тесту `psychology` у `WFRP_TEST_KEYS`. Зараз у даних стоїть `cool`.
