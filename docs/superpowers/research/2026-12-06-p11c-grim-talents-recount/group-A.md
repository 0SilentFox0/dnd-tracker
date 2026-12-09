# Ч11c — перерахунок групи A (таланти-модифікатори тестів навичок): 56 рядків

Дата: 2026-12-08, main `2861c3e88`. Код не змінювався. Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md` (таланти — p114–p128).

## 0. Що перевірено в коді

- **`wfrpTestMod` безумовний.** Схема (`systems/wfrp/rules/ability-effects.ts:271`) — `test` (`*`, `skill`, `skill:spec`, характеристика або група), `sl`, `advantage`, `difficultyStep`, `target`, `rangeFt`. Поля умови/ситуації **немає**. Рушій — `wfrpTestBonus` (`systems/wfrp/rules/percentile/test-bonus.ts:92`): бере всі пасивні `wfrpTestMod` носія через `collectModifiers` і фільтрує лише `testKeyMatches(effect.test, ref)` (`:45`). Отже ситуативний талант (Alms Charm «Charm під час жебракування») зараз дає Advantage на **кожен** тест Charm.
- **Хто читає `wfrpTestBonus`:** кидок на аркуші (`systems/wfrp/rules/sheet-test/index.ts:148`), атака/парирування/ухил (`combat/resolve-attack/{setup,melee,ranged}.ts`), каст і ченелінг (`magic/cast-test/setup.ts:54`, `magic/channel.ts:38`), опір магії (`magic/resist-test.ts:90`), тести психології (`traits/psych-test.ts:66` → страх `traits/psychology.ts:344`, лють `traits/passions/tick.ts:138`). Endurance-тести станів (`conditions/tick.ts:45`) і втрата ченелінгу бонус **не читають**. Даунтайм читає `wfrpTestMod` окремо, теж без умов (`downtime/mods.ts:56-68`).
- **Наслідок для поточних даних (баг надмірного застосування):** `steel-nerves`/`unbowed-will` (Cool, Advantage) уже діють на **всі** тести страху й люті в бою; `road-worn` (Endurance) — на всі Endurance з аркуша й даунтайму; `fast-runner`/`spring-back` — на всі Athletics. Тому вердикт P для `SK_SITUATIONAL` чесний.
- **Групи тестів уже є — це готовий механізм «ситуації від рушія».** `WFRP_TEST_GROUPS = magick | resistMagic | corruption` (`percentile/test-groups.ts:1`); рушій ставить `ref.groups` (`resist-test.ts:93`, `channel.ts:41`, `cast-test/setup.ts:63`, `corruption/exposure.ts:38`), `testKeyMatches` їх враховує (`test-bonus.ts:55`). Групи `fear` немає: тест страху кличе `selfTest(...)` з дефолтним `COOL_REF` без груп (`psychology.ts:344-352`).
- **Діалог кидка на аркуші не має вибору ситуації.** `systems/wfrp/ui/RollDialogBody.tsx:17-50` — лише складність і `FortunePicker`. `extra` пропускає тільки `fortune|rerolls|critical` (`sheet-test/extra.ts:8`). Прецедент «ситуацію декларує гравець/DM при кидку» є в атаці: `WfrpAttackMods` (`cover`, `highGround`, `badFooting`…; `percentile/fortune.ts:33-46`).
- **Дані для UI-вибору:** `SheetAbility` у `types/characters.ts:240` — це D&D-характеристики, ефектів талантів клієнт не має. WFRP-блок аркуша будується сервером у `systems/wfrp/rules/characteristics/sheet-block.ts:74` і читається через `SHEET_SLOT` (`rules/slots.ts:96`, клієнт — `hooks/useSheetFortune.ts:50`) — сюди природно додати список ситуативних модифікаторів.
- **«Units die замість SL»** є лише в даунтаймі: `wfrpDowntimeMod.unitsSl` (`ability-effects.ts:371`) → `rollDowntimeTest` `sl = passed && unitsSl ? max(sl, roll % 10) : sl` (`downtime/roll.ts:51`). На аркуші й у `wfrpTestMod` цього немає.
- **Немає:** extended-тестів (даунтайм `train` дає знижку за SL одного кидка, `downtime/endeavours.ts:251`); опозиційних тестів на аркуші; хука «при отриманні стану X — тест, щоб уникнути». Є прецедент `wfrpOnCritTaken {test, onFail}` (`ability-effects.ts:264`). Стан `surprised` є в каталозі (`conditions/catalog.ts`), `prone` — теж.
- **Каталог навичок** (`skills/catalog.ts:113+`): є `drink`, `traps`, `play`, `performance` (open), `stealth:{rural,underground,urban}`, `entertain:{acting,comedy,singing,storytelling}`, `lore` (open), `trade` (open). Усі ключі в даних групи валідні.
- **Класифікатор:** усі 39 struct-рядків — `structured` + ручний вердикт; 17 `SK` — `empty` → NONE незалежно від вердикту (`scripts/content/lib/classify.ts:42,75`).

## 1. Рядки

Тип: **D** — лише дані/вердикт сьогодні; **SIT-1 / UNITS-1 / COND-1** — можливість із §2; **EXT** — поза групою; **NARR**.

### 1.1 `SK_SITUATIONAL` (23, усі P struct)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| alms-charm | P `SK_SITUATIONAL` struct | Panhandle p123: Adv на Charm під час жебракування, вкл. Income Endeavour | ситуація `begging` | SIT-1 | F |
| coin-lore | P `SK_SITUATIONAL` struct | Numismatics p123: Adv Lore (Heraldry) щоб визначити походження монети; Evaluate — units die | ситуація `identifyCoins` (Grim лишив тільки Adv; канонний units die — опційно UNITS-1 на `evaluate`) | SIT-1 | F |
| fast-runner | P `SK_SITUATIONAL` struct | Sprinter p126: Adv Athletics щоб бігти й стрибати | ситуація `runJump` | SIT-1 | F |
| fervent-cause-faith | P `SK_SITUATIONAL` struct | Impassioned Zeal p121: Adv Charm, коли говориш про свою справу; Disadv, коли брешеш про неї | ситуації `ownCause` (+adv) і `lieAboutCause` (+disadv, другий ефект) | SIT-1 | F |
| fervent-cause-guild | те саме | те саме (p121) | те саме | SIT-1 | F |
| fervent-cause-homeland | те саме | те саме (p121) | те саме | SIT-1 | F |
| haggler-s-instinct | P `SK_SITUATIONAL` struct | Dealmaker p117: Adv на **будь-який** Haggle | нічого — Haggle завжди торг | D | F |
| helm-craft | P `SK_SITUATIONAL` struct | Pilot p124: Adv на Row і Sail (безумовно; «небезпечні води» — флейвор) | нічого; опис Grim «when passing through danger» звузив канон — виправити текст | D | F |
| keen-ears | P `SK_SITUATIONAL` struct | Acute Sense (Hearing) p114 — у каноні право на тест, Grim дає edge на слух | ситуація `hearing` | SIT-1 | F |
| keen-sense-smell | P `SK_SITUATIONAL` struct | Acute Sense p114 (Grim: Adv Perception на нюх) | ситуація `smell` | SIT-1 | F |
| keen-sense-taste | P `SK_SITUATIONAL` struct | Acute Sense p114 | ситуація `taste` | SIT-1 | F |
| keen-sense-touch | P `SK_SITUATIONAL` struct | Acute Sense p114 | ситуація `touch` | SIT-1 | F |
| lamp-lit-studies | P `SK_SITUATIONAL` struct | Bookish p116: Adv на **будь-який** Research | нічого | D | F |
| rallying-voice | P `SK_SITUATIONAL` struct | Inspiring p121: Adv Leadership у бою | ситуація `inCombat` (на аркуші — галочка) | SIT-1 | F |
| river-reader | P `SK_SITUATIONAL` struct | відповідника нема (Grim): edge на навігацію річками | ситуація `river` | SIT-1 | F |
| road-worn | P `SK_SITUATIONAL` struct | відповідника нема (Grim): edge на витривалість у довгій дорозі | ситуація `longJourney` | SIT-1 | F |
| silver-tongue | P `SK_SITUATIONAL` struct | Grim: edge на «Charm-style social tests» = Charm (найближчий канон Cat-tongued p116 — лише брехня) | нічого за текстом Grim | D | F |
| spring-back | P `SK_SITUATIONAL` struct | Jump Up p121: Adv Perform (Acrobatics) поза боєм; отримавши Prone — одразу Challenging Athletics, щоб встати | ситуація `acrobatics` + хук «Prone → тест → зняти» | SIT-1 + COND-1 | F |
| steel-nerves | P `SK_SITUATIONAL` struct | відповідника нема (Grim): edge, опираючись страху | група рушія `fear` у тесті страху + та сама ситуація на аркуші | SIT-1 | F |
| trail-sense | P `SK_SITUATIONAL` struct | відповідника нема (Grim): навігація в дикій місцевості | ситуація `wilderness` | SIT-1 | F |
| trouble-sniffer | P `SK_SITUATIONAL` struct | Nose for Trouble p123: Adv на **будь-який** Intuition; знає, де бійки/азарт | нічого; опис Grim звузив канон — виправити текст | D | F |
| unbowed-will | P `SK_SITUATIONAL` struct | Iron Will p121: Adv Cool, щоб опиратися впливу (Fellowship-тест або магія) | `cool` + група `resistMagic` (рушій) або ситуація `resistInfluence` (аркуш) | SIT-1 | F |
| underfoot | P `SK_SITUATIONAL` struct | відповідника нема (Grim, Hearthkin): edge, прослизаючи крізь натовп | ситуація `crowd` | SIT-1 | F |

### 1.2 `SK` (17, усі N empty)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| barge-hand | N `SK` empty | Waterman p128: успішний Row/Sail на річці чи озері — SL або units die; рахується за двох членів екіпажу | `wfrpTestMod row/sail unitsSl when river`; екіпаж — наратив | UNITS-1 + SIT-1 | F |
| court-manners | N `SK` empty | Etiquette p119: зливаєшся з групою, GM попереджає (без бонусу); Grim додає edge серед знаті | `wfrpTestMod charm/gossip adv when nobles` | SIT-1 | F |
| danger-sense | N `SK` empty | Sixth Sense p126: перед пасткою/засідкою — Challenging Intuition, на успіх помічаєш | хук «Surprised → Intuition → зняти»; без нього — дозвіл на тест (NARR) | COND-1 | F |
| deck-steady | N `SK` empty | Sea Legs p125: без тестів на морську хворобу; Grim: Adv на тести в морі | `wfrpTestMod * adv when atSea`; морська хвороба не змодельована — наратив | SIT-1 | F |
| fast-talker | N `SK` empty | Blather p115 (opposed Charm vs Cool); Grim: edge, щоб відбрехатися | `charm adv when talkOutOfTrouble` | SIT-1 | F |
| iron-stomach | N `SK` empty | Grim (близько до Carouser p116, отрута): edge на опір гнилі/зіпсованій їжі | `endurance adv when spoiledFood` | SIT-1 | F |
| lip-reader | N `SK` empty | Lip Reading p122: Challenging Intuition, щоб прочитати по губах | застосунку нічого рахувати — Intuition і так кидається з аркуша; це дозвіл | NARR | NARR |
| page-turner | N `SK` empty | Speedreader p126: подвоює SL у Extended Research | extended-тестів у застосунку немає | EXT (L, поза 11c) | N |
| plot-weaver | N `SK` empty | Schemer p125: успішний Gossip або Lore (Politics) — SL або units die | `wfrpTestMod gossip unitsSl` + `lore:politics unitsSl` | UNITS-1 | F |
| sea-dog | N `SK` empty | Grim (морський варіант Waterman p128): у морі Row/Sail — SL або units die | `row/sail unitsSl when atSea` | UNITS-1 + SIT-1 | F |
| seasoned-reveller | N `SK` empty | Carouser p116: без наслідків від помірного пиття; Adv на Consume Alcohol і на Endurance проти отрути | сьогодні: `wfrpTestMod drink adv`; Endurance проти отрути — SIT-1 `poison` (опційно) | D | F |
| spellbinding-speaker | N `SK` empty | Master Orator p122: Adv Lore, коли аргументуєш перед суддею/натовпом | `lore adv when arguingCase` | SIT-1 | F |
| spring-legs | N `SK` empty | Strong Legs p127: успішний Athletics, щоб бігти/стрибати — SL або units die | `athletics unitsSl when runJump` | UNITS-1 + SIT-1 | F |
| stacked-deck | N `SK` empty | Cardsharp p116: у Opposed Gamble на дублі — перекидаєш суперника; гасить його Sleight of Hand | edge при шахрайстві — SIT-1 `cheating` (gamble/sleight-of-hand); перекид суперника — опозиційних тестів на аркуші нема | SIT-1 | P |
| steady-hands | N `SK` empty | Grim (дух Surgery p127): edge на делікатну роботу — хірургія, ремонт | `heal`/`trade adv when delicateWork` | SIT-1 | F |
| striking-looks | N `SK` empty | Attractive p115: успішний Charm на тих, кого ти приваблюєш — SL або units die | `charm unitsSl when attracted` | UNITS-1 + SIT-1 | F |
| tail-master | N `SK` empty | Shadow p125: стежиш непомітно; якщо тебе помітили Perception — вирішуєш, чи лишитись | ні кидка, ні рахунку — вибір гравця | NARR | NARR |

### 1.3 Ключ `NARR`, але вердикт P struct (13). Ключ неправильний — бонус до тесту повний і безумовний; наративна частина — дрібний додаток (за прецедентом SRD → FULL)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| accent-mimic | P `NARR` struct | Mimic p122: Adv Entertain (Acting, Comedy) і Perform (Clowning); копіює акценти | нічого за Grim; опційно `performance:clowning adv` | D | F |
| alley-prowler | P `NARR` struct | Alley Cat p114: Adv Stealth (Urban); знає короткі шляхи | нічого | D | F |
| easy-talker | P `NARR` struct | Gregarious p120: Adv Gossip | нічого | D | F |
| inner-compass | P `NARR` struct | Orientation p123: Adv Navigation; знає, де північ | нічого | D | F |
| looming-menace | P `NARR` struct | Menacing p122: Adv Intimidate | нічого | D | F |
| palm-greaser | P `NARR` struct | Briber p116: Adv на будь-який Bribery | нічого | D | F |
| quick-reckoner | P `NARR` struct | Super Numerate p127: Adv Evaluate; відчуває час | нічого | D | F |
| snare-wise | P `NARR` struct | Trapper p128: Adv Set Trap (`traps`) | нічого | D | F |
| true-ear | P `NARR` struct | Perfect Pitch p123: Adv Entertain (Singing) і Play (Any) | нічого | D | F |
| tunnel-stalker | P `NARR` struct | у WFRP5 core відповідника нема (Grim): Adv Stealth під землею | нічого | D | F |
| wall-climber | P `NARR` struct | Scale Sheer Surface p125: Adv Climb; лізе навіть на прямовисні стіни | нічого | D | F |
| whip-hand | P `NARR` struct | Crack the Whip p117: Adv Drive; тварини діють без тесту; +1 Movement у погоні | нічого (возів і погонь у застосунку нема — решта наратив) | D | F |
| wildwalker | P `NARR` struct | Rover p125: Adv Stealth (Rural) | нічого | D | F |

### 1.4 `TRADE_TEST_OUTSIDE_DOWNTIME` (3, P struct) — ключ правильний

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| seasoned-tradesman-brewer | P `TRADE_TEST_OUTSIDE_DOWNTIME` struct | Master Tradesman p122: **будь-який** успішний тест цього Trade — SL або units die | `wfrpTestMod trade:brewer unitsSl` (аркуш + даунтайм); `wfrpDowntimeMod` прибрати | UNITS-1 | F |
| seasoned-tradesman-carpenter | те саме | p122 | `trade:carpenter` | UNITS-1 | F |
| seasoned-tradesman-smith | те саме | p122 | `trade:smith` | UNITS-1 | F |

## 2. Можливості

### SIT-1 — ситуативний `wfrpTestMod` (`when`), M

Одна загальна механіка на 30 рядків. Ситуацію або ставить рушій сам, або гравець позначає галочкою при кидку.

- **Схема:** `wfrpTestMod.when?: WfrpSituation` — закритий перелік ключів `WFRP_SITUATIONS` (поруч із `percentile/test-groups.ts`). У переліку групи рушія (`fear`, `resistMagic`, `magick`, `corruption`) і заявлені ситуації з цієї групи: `begging, identifyCoins, runJump, ownCause, lieAboutCause, hearing, smell, taste, touch, inCombat, river, longJourney, acrobatics, wilderness, resistInfluence, crowd, nobles, atSea, talkOutOfTrouble, spoiledFood, poison, arguingCase, cheating, delicateWork, attracted` (~29). Ключ закритий, бо його треба перекласти (`gameTerms.wfrpSituations.<key>` в обох локалях). Рядок редактора (`ability-effect-rows.ts:288`) отримує `select` `when`, `describe` дописує «(коли …)».
- **Рушій:** у `wfrpTestBonus` (`test-bonus.ts:116`) ефект із `when` зараховується, лише якщо `ref.groups?.includes(when)` або `when ∈ ref.situations` (нове поле `WfrpTestRef.situations?: readonly string[]`). Автоматичні тести в бою передають лише групи, тож заявлені ситуації там не спрацьовують. Це заразом лікує надмірне застосування з §0. Новий код у рушії один: тест страху (`psychology.ts:344`) передає `{...COOL_REF, groups: ['fear']}`. Решта груп уже ставиться.
- **Аркуш (сервер):** `parseWfrpSheetExtra` (`sheet-test/extra.ts:8`) приймає `situations: string[]` (≤10, кожен ∈ `WFRP_SITUATIONS`). `rollWfrpSheetTest` (`sheet-test/index.ts:148`) кладе їх у `ref.situations`. У результат і лог додається `situations`, щоб DM бачив, що заявлено.
- **Аркуш (UI):** `wfrpSheetBlock` (`characteristics/sheet-block.ts:74`) додає `situational: {test, when, source}[]`, де `source` — назва таланту (з пасивних `wfrpTestMod` персонажа, що мають `when`). `RollDialogBody` бере їх із `SHEET_SLOT`, фільтрує за поточним тестом через чистий `testKeyMatches` і показує галочки «Panhandle — жебракування» під полем складності. Вибране йде в `extra.situations` (хук на зразок `useSheetFortune`). Якщо ситуативних модифікаторів нема, блок не показується.
- **Даунтайм:** `downtimeModsOf` (`downtime/mods.ts:56`) пропускає ефекти з `when`, якщо ендевор не заявив цю ситуацію. Опційно (S): `earn` через Charm без професії (`endeavours.ts:93`) заявляє `begging` — тоді канонний «Income Endeavour» Panhandle теж працює.
- **Валідатор пакета:** `when` ∈ переліку. Ключ `when` без дублювання на рівні групи: група рушія й заявлена ситуація — один простір імен.
- **Розблоковує:** 18 `SK_SITUATIONAL` (усі, крім 5 D-рядків; `spring-back` — разом із COND-1) і 10 `SK`: court-manners, deck-steady, fast-talker, iron-stomach, spellbinding-speaker, steady-hands, stacked-deck (до P), а разом з UNITS-1 — barge-hand, sea-dog, spring-legs, striking-looks.
- **Чому FULL, а не PARTIAL:** бонус реально входить у кидок, а «застосовність» декларується при кидку так само, як `cover`/`highGround` в атаці (`WfrpAttackMods`). Так і за столом: ситуацію визнає GM.
- **Ризики:** (1) закритий перелік росте з контентом — тримати ключі загальними (`atSea`, а не `atSeaInStorm`). (2) `SheetAbility` не підходить, потрібне саме нове поле в WFRP-блоці. (3) i18n-тести на ключі `wfrpSituations` в обох локалях. (4) Перевірити `system-literals`-ретчет: ключі живуть лише в `systems/wfrp`.

### UNITS-1 — `wfrpTestMod.unitsSl`, S

- **Схема:** `unitsSl?: true` у `WfrpTestModSchema`. `refine` «не порожній» приймає й ефект лише з `unitsSl`. Рядок редактора — `toggle`, як у `wfrpDowntimeMod` (`ability-effect-rows.ts:430`).
- **Рушій:** `WfrpTestBonus.unitsSl: boolean` (OR по ефектах, що пройшли фільтр). У `rollWfrpSheetTest` після `resolvePercentileTest`: на успіху `sl = max(sl, roll % 10)`, як у `downtime/roll.ts:51` (винести спільний хелпер у `percentile/`). У `downtimeModsOf` — `out.unitsSl ||= effect.unitsSl`. Бою не потрібно: усі цільові навички небойові.
- **Дані:** seasoned-tradesman ×3 переходять з `wfrpDowntimeMod` на `wfrpTestMod trade:X unitsSl` (одне джерело для аркуша й даунтайму). Плюс plot-weaver; разом із SIT-1 — barge-hand, sea-dog, spring-legs, striking-looks; опційно coin-lore (`evaluate`).
- **Розблоковує:** 4 сам (3 trade + plot-weaver), ще 4 разом із SIT-1. Поза групою — канонні Surgery p127 (`heal` поза боєм), Numismatics, якщо такі рядки є в інших групах.
- **Ризики:** гравець на аркуші не бачить, звідки взявся SL — додати `unitsUsed: true` у результат, щоб UI показав «units die».

### COND-1 — «отримавши стан — тест, щоб його уникнути», M (бажано спільно з іншими групами)

- **Схема:** `wfrpConditionSave { kind, condition: 'prone' | 'surprised' | …, test: skill key, difficulty? }`, сусід `wfrpOnCritTaken` (`ability-effects.ts:264`).
- **Рушій:** у місці, де WFRP-стан накладається на учасника, — якщо в носія є такий ефект: `selfTest` з відповідним ref, на успіх стан не накладається / знімається, лог-рядок.
- **Розблоковує:** spring-back (Prone → Athletics) і danger-sense (Surprised → Intuition). Канонний Resolute p124 («отримавши стан — Cool, щоб зберегти Momentum») близький, але не той самий.
- **Ризики:** не перевірено, чи є в WFRP одна точка накладання стану (стани ставлять атака, заклинання, DM-інструменти). Якщо точок кілька — L. Тоді danger-sense чесно віддати в NARR (дозвіл на Intuition-тест, який і так кидається з аркуша), а spring-back лишити P.

### EXT — extended-тести (поза групою, L)

Лише page-turner. У застосунку немає накопичення SL між кидками. Окрема механіка заради одного рядка не варта — лишити N у бюджеті NONE ≤ 10 або повернутися, коли extended-тести з'являться для інших систем.

## 3. Підсумок групи

| стан | F | P | N | NARR |
|---|---|---|---|---|
| зараз | 0 | 39 | 17 | 0 |
| (а) лише D | 19 | 21 | 14 | 2 |
| (б) D + S (UNITS-1) | 23 | 18 | 13 | 2 |
| (б′) D + UNITS-1 + SIT-1 | 50 | 2 | 2 | 2 |
| (в) усе (+ COND-1) | 52 | 1 | 1 | 2 |

У (б′) лишаються P: spring-back (чекає COND-1) і stacked-deck (опозиційний перекид); N: danger-sense (COND-1) і page-turner (EXT).

- **D-рядки (сьогодні, лише `verdicts.json` + дрібні дані):** 13 рядків `NARR`-ключа → FULL з ключем `SK` (або без ключа); haggler-s-instinct, lamp-lit-studies, helm-craft, trouble-sniffer, silver-tongue → FULL; seasoned-reveller — додати `wfrpTestMod drink advantage` → FULL; lip-reader, tail-master → NARRATIVE. Виправити описи Grim у helm-craft і trouble-sniffer під канон (вони звузили безумовний бонус).
- **Неправильні ключі:** 13 × `NARR` (мають бути `SK`, наратив — лише додаток); lip-reader і tail-master мають бути `NARR`, а не `SK`; danger-sense і spring-back — додати `COND`; page-turner — `EXT`, а не `SK`. `TRADE_TEST_OUTSIDE_DOWNTIME` правильний.
- **Рекомендація:** **11c-1** — усі D + UNITS-1 (S) + SIT-1 (M). Це повний ремонт групи: +50 F, і заодно прибирається реальний баг (Cool/Endurance/Athletics-бонуси, що зараз спрацьовують у кожному тесті страху/люті). **11c-2** — COND-1, якщо інші групи теж просять хук на стан (Resolute тощо); інакше danger-sense → NARR, spring-back лишити P. page-turner — свідомо в NONE-бюджет.
