# Ч11c — перерахунок групи C (NARRATIVE, вибір заклинань, розвиток і решта): 59 рядків

Дата: 2026-12-08, main `2861c3e88`. Код не змінювався. Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md` (таланти p114–p128, правила p044, p130, p215, p236).

## 0. Що перевірено в коді

- **`wfrpTestMod`** (`systems/wfrp/rules/ability-effects.ts:271`): `test` = `*` | ключ навички (`art:painting`) | група (`magick`, `resistMagic`, `corruption`; `percentile/test-groups.ts:1`), `sl`, `advantage`, `difficultyStep`, `target`, `rangeFt`. **Умови чи ситуації немає.** `wfrpTestBonus` (`percentile/test-bonus.ts:92`) застосовує кожен збіг без умов. Аркуш (`sheet-test/index.ts:148`) і бій (melee/ranged/cast/resist/channel) читають його. **Ситуативного перемикача при кидку немає**: `sheet-test/extra.ts:7` приймає лише `fortune|rerolls|critical`. Ключ без spec збігається з будь-якою спеціалізацією (`test-bonus.ts:45`). Тому `language` зачепить і `language:magick`, тобто каст (`magic/cast-test/setup.ts:63`).
- **Тести на кінець стану** (`conditions/end-test.ts:66-80`, зокрема Poisoned) і **тести хвороб у downtime** (`downtime/ailments.ts:37`) `wfrpTestBonus` **не читають** і груп «resist poison/disease» не мають.
- **Немає ліміту «раз на сесію».** `LimitsSchema` (`lib/utils/abilities/schema/ability.ts:40`) має `perBattle/perRound/perTurn/perRest`, `perSession` немає. Хук сесії є: `rest.onSession` (`systems/wfrp/rules/session.ts:6`, `systems/wfrp/index.ts:137`) скидає лише Fortune.
- **Fortune max** = `c.fortune ?? c.fate` (`characteristics/keys.ts:80`). Його читають пул (`resource-pools.ts:11`), сесія й аркуш (`characteristics/sheet-block.ts:156`). Таланти не враховуються.
- **Поріг Corruption** = TB + WPB (`corruption/threshold.ts:4`). Його читають `plan-grant.ts:138`, `server/corruption-handler.ts:173` і `sheet-block.ts:161`. Обробник уже має `sheetEffectsOf` (`corruption-handler.ts:115`), тобто ефекти талантів доступні на сервері.
- **Miscast** (`magic/miscast.ts:86`) робить один `rollSlot`. `rollSlot` уже приймає `offset` (`tables/resolve.ts:16`): ним зсуваються Sin/Channelling. «−20» і «кинь двічі» не підтримуються. **Шкода заклинань** — `wfrpSpellPower` (`magic/spell-damage.ts:53`). Бонусу для Miracle немає, `PRAYER_KINDS` є (`magic/constants.ts:21`).
- **`wfrpTalent`-прапорці** (`trait-kinds.ts:47`: `ambidextrous, dualWielder, trickRider, strongLegs, warLeader`) читає `hasTalent` (`traits/talents.ts:9`). Прецедент для War Wizard: `dualWielderFree` + `spendMomentum` (`combat/momentum.ts:66-75`). Ефекти таланта повторюються **на кожен ранг** (`advancement/talent-groups.ts:19`), тож ранг = кількість збігів.
- **Frenzy** у Grim (`edition.preset canon5e` → `psychologyModel: 'extended'`, `edition/profiles.ts:94`) працює повністю: `tryEnterFrenzy` (`traits/passions/tick.ts:113`) робить WP-тест (p184), далі бонуси, обмеження руху і Fatigued після. Варіанта «без тесту» немає.
- **Сенси.** `flag sense darkvision` читає лише ядровий зір/туман (`lib/utils/battle/vision/sight.ts:19`). **WFRP не накладає Disadvantage у темряві** (канон p130: Melee/Ranged/Perception на ціль у темряві), у `systems/wfrp/rules/combat` згадок світла немає.
- **Розвиток.** `careerPrice` (`advancement/career.ts:211`): поза кар'єрою ×`outOfCareerMultiplier` (2). У canon5e `careerOnly` (`server/advance-handler.ts:116`) **забороняє** купувати поза кар'єрою advanced-навички й таланти (`plan.ts:182`). Канон p044: basic поза кар'єрою коштує ×2, advanced лише через Training. Механізму «талант робить навичку кар'єрною» або «фіксована ціна» немає. Ціни рахуються і на клієнті (`ui/AdvancementTab.tsx`, `ui/advancement/AdvanceSections.tsx`).
- **Заклинання.** `wfrpSpellList` → `server/participant/learned-spells.ts` додає **всі** заклинання списку до `knownSpells` під час збирання учасника бою. Ручний `knownSpells` уже зберігається (`ui/spells/KnownSpellsEditor.tsx`). Це вільний селект без фільтра, ліміту й XP: будь-хто, хто редагує персонажа, додає будь-яке WFRP-заклинання. **Сховище для вибору є, зв'язку «талант → N на вибір зі списку» немає.** Каст не перевіряє, чи навчений Language (Magick) (`cast-test/setup.ts`), тож «Channelling/Language як Basic» (Witch!) працює вже сьогодні. Списки Grim: `Cantrips` 29 petty; `School of *` 8 шкіл; `Thornwitchery` 11. **Списку `Rites of the Forge-Fathers` немає** (`spells.json`, а канон p215 каже, що дварфійські предки-боги не мають благословень).
- **Downtime** (`downtime/types.ts:24`): `earn|train|tend|rest|custom`. Немає crafting-ендевору, «кримінального» доходу, ліків/доз і фуражу. У `wfrpDowntimeMod` є `coins` (плюс), а множника немає (`ability-effects.ts:359`, `endeavours.ts:216`). Предмети в Grim вимкнені (`rules.json`, `items.enabled: false`).
- **Верхова їзда:** рушій не вимагає Ride-тестів (`combat/mounted.ts`), тож Ride кидається лише на аркуші, де `wfrpTestMod` працює.

## 1. Рядки

Форма: **e** — empty, **n** — noteOnly, **s** — struct. Тип: **D** — лише дані/вердикт сьогодні; **S/M + ID** — можливість із §2; **NARR** — чесний наратив.

### 1.1 Зараз NARRATIVE (32)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| crowd-reader | NARR, n | ≈ Public Speaker p124 (Advantage на Charm до натовпу). Опис Grim без кидка: «DM каже настрій натовпу» | — | NARR | NARR |
| dose-maker | NARR, n | Pharmacist p124: +1 доза ліків | Крафту ліків немає, предмети вимкнені | NARR | NARR |
| double-life | NARR, n | Secret Identity p125: друга особа з кар'єрою й Status, також для Income | Можна було б Income з іншим Status, але це нішево. Лишити | NARR | NARR |
| dutiful-aide | NARR, n | Supportive p127: ігнорує штраф Status для Charm до старших **і Advantage на Charm, щоб запобігти** | Штрафу Status у застосунку немає. Advantage на Charm — ситуативний кидок, який застосунок порахує. Опис Grim вирівняти з каноном | M SIT-1 | F |
| face-changer | NARR, n | Master of Disguise p122: на успіху Entertain (Acting) береш SL **або units die** | `wfrpTestMod {test:'entertain:acting', unitsSl}` + опис | S UNITS-1 | F |
| game-finder | NARR, n | Hunter's Eye p120: годує себе + IB інших | Фуражу/їжі немає | NARR | NARR |
| gentle-birth | NARR, n | Noble Blood p123: +1 Status Tier у гарному вбранні, вхід у Noble | Соціальне. Порівнянь Status у тестах немає | NARR | NARR |
| green-thumb | NARR, n | Відповідника немає (≈ Rover p125). Опис Grim — DM дозволяє збирати трави | — | NARR | NARR |
| jack-of-repairs | NARR, n | Tinker p127: Trade як Basic під час ремонту. З ≥1 advance — Advantage на ремонт, удвічі швидше | Ситуативний Advantage (SIT-1). «Basic» = дозволити ненавчений Trade-тест (`sheet-test/index.ts:98`) лише для ремонту | M SIT-1 | P |
| lawless-earner | NARR, n | Criminal p117: успішний Income з кримінальної справи → ×2 монет | Earn-ендевор є. Потрібні позначка «кримінальна справа» й множник монет | S DT-1 | F |
| lettered | NARR, n | Read/Write p124 | — | NARR | NARR |
| line-and-net | NARR, n | Fisherman p119: годує себе + IB інших | Фуражу немає | NARR | NARR |
| long-memory | NARR, n | Origin Grim (Veyl), відповідника немає | — | NARR | NARR |
| marked-fate | NARR, n | Doomed p118: смерть за пророцтвом → союзники відновлюють Fortune, наступний персонаж +1 Fate | Подія наративна. DM править пули вручну | NARR | NARR |
| masterwork-maker | NARR, n | Magnum Opus p122: шедевр, бонуси на розсуд GM | — | NARR | NARR |
| memory-palace | NARR, n | Tower of Memories p128: на успіху Lore береш SL або units die | `wfrpTestMod {test:'lore', unitsSl}` + опис | S UNITS-1 | F |
| minor-gift | NARR, n (reason у вердикті) | Petty Magic p123: 3 petty на вибір, далі за XP (50/100/150…) | Вибір 3 зі списку `Cantrips` (SPELL-1). Купівля наступних за XP (SPELL-2) | M SPELL-1 (+SPELL-2) | P (F з SPELL-2) |
| night-owl | NARR, n | Відповідника немає. DM знімає втому за безсонну ніч | Сну й втоми поза боєм немає | NARR | NARR |
| parade-ground-voice | NARR, n | ≈ Public Speaker p124 / Commanding Presence p117. Опис Grim без кидка | — | NARR | NARR |
| quick-study | NARR, n | Origin Grim. DM скорочує час навчання ремеслу | Можна `wfrpDowntimeMod {endeavour:'train', skill:'trade', sl:1}`, але це переосмислення. Рішення власника | NARR (опц. D) | NARR |
| relic-sense | NARR, n | Detect Artefact p117: дотиком знати, чи предмет магічний | Предмети вимкнені | NARR | NARR |
| respected-rogue | NARR, n | Kingpin p121: знімає підозру й обмеження кар'єр від Criminal | Обмеження кар'єр від Criminal не змодельоване | NARR | NARR |
| sacred-sight | NARR, n | Holy Visions p120: знати святу землю, бачити Blessings/Miracles/Chaos-закляття | Інформаційне | NARR | NARR |
| saddle-hardened | NARR, n | Roughrider p125: дія коня без Ride-тесту; **Ride з Advantage**; +1 Movement у погоні | `wfrpTestMod {test:'ride', advantage:'advantage'}` вже вміє. Рушій Ride-тестів не вимагає, погоні немає. Опис вирівняти | D | F |
| stone-sense | NARR, n | Origin Grim (Delver) | — | NARR | NARR |
| tongue-for-tongues | NARR, n | Linguistics p121: Advantage на Language (не Magick); advance Language завжди 50 XP | Advantage на `language` зараз зачепить каст. Потрібне виключення spec і фіксована ціна. Опис Grim (ранг 3) вирівняти, maxRank → 1 | M ADV-1 | F |
| unremarked | NARR, n | Beneath Notice p115 | — | NARR | NARR |
| way-with-beasts | NARR, n | Animal Affinity p114: дикі тварини не нападають | Рішення ШІ/DM | NARR | NARR |
| weather-eye | NARR, n | Відповідника немає | — | NARR | NARR |
| weave-seer | NARR, n | Second Sight p125, p236: бачить Вітри; Advantage на Channelling у насиченому місці | «Насичення» місця не змодельоване | NARR | NARR |
| weave-sense | NARR, n | Magical Sense p122: чути каст у радіусі Perception ярдів | Інформаційне | NARR | NARR |
| wild-spark | NARR, n (reason у вердикті) | Witch! p128: 1 закляття з будь-якої Colour/Witch Lore без Arcane Magic, Channelling/Language як Basic; наступні за 200, +100 XP | Вибір 1 зі списків `School of *` + `Thornwitchery` (SPELL-1). Basic-каст працює вже сьогодні. XP за наступні — SPELL-2 (в описі Grim цього немає) | M SPELL-1 | F |

**Нечесні NARR (9):** dutiful-aide, face-changer, jack-of-repairs, lawless-earner, memory-palace, minor-gift, saddle-hardened, tongue-for-tongues, wild-spark. У кожного є кидок, монети чи вибір, який застосунок рахує. Решта 23 чесні.

### 1.2 ADVANCE_FREE (10, P struct)

Канон: Artistic p115 (Art — **basic**; «може завжди розвивати Art» → поза кар'єрою без ×2; **Advantage** на Art у своєму медіумі). Craftsman p117 (Trade — **advanced**; Advantage; може розвивати навіть поза кар'єрою, а в canon5e зараз це **заборонено**).

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| artist-s-gift-calligraphy | P `ADVANCE_FREE`, s (`art:calligraphy` **sl +1**) | Artistic p115 | **Баг даних:** канон дає Advantage, а не +1 SL → `advantage:'advantage'`. Розвиток поза кар'єрою — ADV-1. (Calligraphy у каноні — Trade, у Grim це Art. Лишаємо) | D + M ADV-1 | F |
| artist-s-gift-painting | те саме (`art:painting` sl +1) | p115 | те саме | D + M ADV-1 | F |
| artist-s-gift-sculpture | те саме | p115 | те саме | D + M ADV-1 | F |
| artist-s-gift-weaving | те саме | p115 | те саме | D + M ADV-1 | F |
| gifted-craftsman-carpenter | P `ADVANCE_FREE`, s (`trade:carpenter` advantage) | Craftsman p117 | Advantage працює. Купівля Trade поза кар'єрою в canon5e заблокована | M ADV-1 | F |
| gifted-craftsman-cook | те саме | p117 | те саме | M ADV-1 | F |
| gifted-craftsman-mason | те саме | p117 | те саме | M ADV-1 | F |
| gifted-craftsman-smith | те саме | p117 | те саме | M ADV-1 | F |
| gifted-craftsman-tanner | те саме | p117 | те саме | M ADV-1 | F |
| gifted-craftsman-weaver | те саме | p117 | те саме | M ADV-1 | F |

Ключ `ADVANCE_FREE` правильний.

### 1.3 ONCE (6, N empty)

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| always-ready | N `ONCE`, e | Well-prepared p128: раз на сесію дістати Trapping Enc 0, списати вартість; більше разів — за Fortune | Предмети в Grim вимкнені, нічого рахувати. **Ключ ONCE не той:** це предмети, а не ліміт | D (вердикт) | NARR |
| focused-mind | N `ONCE`, e | Strong-minded p127: раз на сесію тест без негативних модифікаторів | Ліміт на сесію + опція кидка «без негативних» (аркуш і бій) | M ONCE-1 | F |
| hardened-against-cold | N `ONCE`, e | Resistant (Threat) p124: раз на сесію авто-успіх тесту проти загрози, далі Advantage на такі тести | Тестів холоду в застосунку немає. Endurance «проти холоду» кидається вручну на аркуші → ситуативний перемикач | M ONCE-1 + SIT-1 | F (без SIT-1 — P) |
| hardened-against-plague | N `ONCE`, e | p124 | Група `resistDisease` у тестах хвороб downtime + авто-успіх | S TG-1 + M ONCE-1 | F (з TG-1 — P) |
| hardened-against-poison | N `ONCE`, e | p124 | Група `resistPoison` у тесті кінця Poisoned (`end-test.ts`) + авто-успіх | S TG-1 + M ONCE-1 | F (з TG-1 — P) |
| roadside-brewer | N `ONCE`, e | Concoct p117: безкоштовний Crafting-ендевор за сесію без майстерні | Crafting-ендевору й предметів немає. **Ключ ONCE не той** (ECON/крафт) | D (вердикт) | NARR |

### 1.4 CASTMOD (4, N empty)

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| battle-weaver | N `CASTMOD`, e | War Wizard p128: Free Action — втратити Momentum і кастувати CN ≤ 5; цього ходу більше жодних тестів магії | Каст як вільна дія за Momentum + блок інших тестів магії | M CAST-2 | F |
| clean-incantation | N `CASTMOD`, e | Instinctive Diction p121: Minor Miscast −20; < 01 → без miscast; на Major не діє | `rollSlot(…, offset−20)` + «нижче 1 = нічого» | S CAST-1 | F |
| steadied-weave | N `CASTMOD`, e | Aethyric Attunement p114: Minor Miscast кинути двічі, взяти кращий; 2-й ранг — те саме для Major | Подвійний кидок. Ранг = кількість прапорців. Опис Grim доповнити 2-м рангом | S CAST-1 | F |
| wrathful-prayer | N `CASTMOD`, e | Holy Hatred p120: Wounds від Miracle +2 | +2 у `wfrpSpellPower`, коли kind = miracle | S CAST-1 | F |

### 1.5 SENSE і по одному

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| deep-sight | P `SENSE`, s (`sense darkvision 60`) | Origin Grim (Delver) ≈ Night Vision p123; темрява p130: Disadvantage на Melee/Ranged/Perception | Сенс працює лише в ядровому зорі. WFRP не накладає штрафу темряви, тож талантові нічого знімати | M DARK-1 | F |
| twilight-eyes | P `SENSE`, s | Origin Grim (Veyl), те саме | те саме | M DARK-1 | F |
| untainted-soul | N `CORR`, e | Pure Soul p124: поріг мутації ×2 | Множник порогу в `corruptionThreshold` (сервер + аркуш) | S CORR-1 | F |
| spell-ward | P `GATE`, s (`wfrpCastMod incoming −3`) | Magic Resistance p122: SL заклинань на тебе −3; не можна вчити Channelling, Arcane/Bless/Chaos/Invoke/Petty/Witch! і навпаки | −3 працює (`incomingCastSl`). Немає взаємного виключення при купівлі | S EXCL-1 (або D, якщо власник визнає обмеження за DM) | F |
| patron-s-boon-forge-fathers | N `GATE_NO_LIST`, e | Bless (Deity) p116: всі Blessings бога. **Канон p215:** предки-боги дварфів не мають жерців і благословень | Ключ правильний: списку `Rites of the Forge-Fathers` немає. Варіанти: (а) написати 5–6 благословень (контент, як інші Rites) + `wfrpSpellList`; (б) прибрати рядок (талант без канону) | D-контент (M) або видалення | F / рядок зникає |
| fortune-s-favour | N `RES`, e | Luck p122: +1 max Fortune за ранг, до 3 | `fortuneMax` не бачить талантів | M RES-1 | F |
| simmering-fury | P `TEST`, s (`wfrpPassion frenzy`) | Frenzy p120, p184: **успішний WP-тест** → Frenzy | Рушій повністю робить канонічний Frenzy. Розбіжність лише в описі Grim («без тесту»). Вирівняти опис з каноном. Альтернатива — `noTest` у `wfrpPassion` (S), але це відхід від канону | D | F |

## 2. Можливості

Нових механік 13, але п'ять із них — S і по одному гачку. Кожну, де можливо, зроблено розширенням наявного ефекту.

- **UNITS-1 (S)** — `wfrpTestMod.unitsSl?: true`: на **успіху** SL = max(SL, units die). Поле вже є в `wfrpDowntimeMod.unitsSl` (`downtime/mods.ts:81`, `downtime/roll.ts`). Додати поле в схему, OR-ом зібрати його у `wfrpTestBonus`, застосувати в `rollWfrpSheetTest` (і в бою, якщо ключ збігся). Розблоковує face-changer, memory-palace (і, ймовірно, Dealmaker/Numismatics-подібні в групах A/B). Ризик: units 0 = 10? Канон p130 трактує 0 як 0 або 10. Звірити з тим, як це вже зроблено в downtime.
- **SIT-1 (M)** — ситуативний `wfrpTestMod.when?: <ключ i18n ситуації>`. Такий мод не застосовується автоматично. У `SheetRollDialog` він стає чекбоксом («проти старших за Status», «ремонт», «проти холоду»), вибір іде в `extra.situations[]` (`sheet-test/extra.ts`), а `wfrpTestBonus` приймає список увімкнених. У бою не діє (або через `AttackModsPicker`, якщо знадобиться). Розблоковує dutiful-aide, jack-of-repairs (P), hardened-against-cold. **Майже напевно є і в групах A/B** — робити одну спільну механіку, ID узгодити з ними.
- **TG-1 (S)** — тест-групи `resistPoison`, `resistDisease` у `percentile/test-groups.ts`. Підключити `wfrpTestBonus`/`testKeyMatches` в `conditions/end-test.ts` (Poisoned, а заодно й решта умов дістане модифікатори) і в `downtime/ailments.ts` (хвороби). Дані: `wfrpTestMod {test:'resistPoison', advantage}`. Розблоковує Advantage-частину hardened-against-poison/plague. Ризик: end-test зараз узагалі ігнорує `wfrpTestMod`, тож підключення змінить кидки для всіх, у кого є `endurance`-моди (це правильно за каноном).
- **ONCE-1 (M)** — «раз на сесію». Новий WFRP-ефект `wfrpSessionPower { power: 'ignoreNegatives' | 'autoPass', test?: ключ|група }`. Стан — `resources.sessionUsed: string[]` (id здібності), очищує `onSession` (`session.ts`). Кидок на аркуші: `extra.power = <abilityId>` (як `fortune`) → сервер перевіряє, що не використано, застосовує (обнулити негативні SL/кроки/disadvantage або авто-успіх), позначає. Для Poisoned у бою — опція в кидку кінця стану. Чому не `LimitsSchema.perSession`: це ядро, а сесії є лише у WFRP. Розблоковує focused-mind і авто-успіх hardened ×3. Ризик: сесію скидає DM (`rest kind: 'session'`), тож без скидання використання «залипне». Це прийнятно, так само як Fortune.
- **CAST-1 (S)** — три нові `TALENT_KINDS`: `instinctiveDiction`, `aethyricAttunement`, `holyHatred`. Гачки такі. `wfrpMiscast` для minor: `offset −20`, а результат < 1 → «miscast немає». `aethyricAttunement` ≥ 1 збіг → minor кидається двічі й береться нижчий (кращий) рядок; ≥ 2 збіги → те саме для major. Ранг рахувати як кількість ефектів (`talent-groups.ts`), бо `hasTalent` булевий і потрібен лічильник. `wfrpSpellPower` для `kind === 'miracle'` і `holyHatred` → крок `+2` у рядку шкоди. Розблоковує clean-incantation, steadied-weave, wrathful-prayer.
- **CAST-2 (M)** — `warWizard`: каст CN ≤ 5 як вільна дія за `loseMomentum`, коли дію вже витрачено. Після цього прапорець стану «магії цього ходу більше немає» блокує cast і channel. Прецедент — `dualWielderFree`/`grantSecondAttack` (`combat/momentum.ts`). Потрібні перевірка в cast-мутації й кнопка в UI касту. Розблоковує battle-weaver.
- **ADV-1 (M)** — `wfrpAdvanceMod { skill: ключ навички/групи, inCareer?: true, flatCost?: number, exceptSpec?: string[] }`. `advance-handler.ts` вантажить таланти персонажа (як `learned-spells.ts`) і передає `advanceMods` у `planPurchase`. `careerPrice` вважає збіг кар'єрним: без ×2 і без блоку `careerOnly`. `priceSkill` бере `flatCost`. Клієнт (`AdvancementTab`, `AdvanceSections`) рахує ту саму ціну з feats кампанії. Плюс крихітне розширення `wfrpTestMod.exceptSpec` для Linguistics (Advantage на `language`, крім `magick`). Розблоковує 10 ADVANCE_FREE і tongue-for-tongues (11 рядків). Ризик: клієнт і сервер мусять рахувати однаково, тож одна чиста функція в `rules/advancement`.
- **SPELL-1 (M)** — `wfrpSpellPick { spellLists: string[], count: 1..5 }`. Сховище вже є (`character.knownSpells`). Додати таке. (1) Чиста функція `spellPicksOf(talents, feats)` → `[{ source, lists, count }]`. (2) `KnownSpellsEditor` групує вибране за талантами («Minor Gift 2/3»), пропонує лише заклинання з `lists` і ховає селект, коли ліміт вичерпано. Ручне додавання поза пулом лишається DM. (3) PATCH персонажа: гравцеві не можна вийти за пул чи ліміт, DM можна. (4) Лоадер нічого нового не потребує: `knownSpells` уже йде в бій. Розблоковує minor-gift (`Cantrips` ×3 → P), wild-spark (`School of *` + `Thornwitchery` ×1 → F). Ризик: колізія зі старими ручними `knownSpells` — рахувати їх «поза пулом» і не ламати.
- **SPELL-2 (M)** — купівля додаткових заклинань за XP: `request.kind = 'spell'` у `planPurchase` з таблицею цін таланту (Petty p123: 50/100/150/200/250 за кількість відомих; Witch! p128: 200 + 100 за кожне). Ціна йде в `wfrpSpellPick.xp?`. Розблоковує F для minor-gift. **Побічне:** Lore Casting / Arcane Magic (p115: 1 закляття + решта за XP) зараз дає весь список через `wfrpSpellList`, тож вони FULL нечесно. Це групи A/B, але SPELL-1/2 дають шлях виправити.
- **DARK-1 (M)** — темрява p130. У WFRP melee/ranged setup (`combat/resolve-attack/setup.ts`) і Perception: якщо клітинка цілі темна за `lightAt` (`lib/utils/battle/vision/light.ts`, лише на мапах зі світлом), атакер отримує Disadvantage, хіба що має `sense darkvision` у межах range (`hasSenseOf`). Розблоковує deep-sight, twilight-eyes, а також юнітів із Night Vision / Dark Vision. Ризик: змінює баланс усіх WFRP-боїв на мапах зі світлом. На мапах без світла нічого не змінюється.
- **CORR-1 (S)** — `wfrpTalent 'pureSoul'` (або `wfrpSheetStat { stat:'corruptionThreshold', mult:2 }`, якщо робити разом із RES-1). `corruptionThreshold(c, effects)` ×2. Ефекти на сервері вже є (`sheetEffectsOf`). На аркуші — через `participant` у `SheetBlockInput`. Розблоковує untainted-soul.
- **RES-1 (M)** — +max Fortune від талантів: `wfrpSheetStat { stat:'fortuneMax', add:1 }` (повтор за ранг). Складність у тому, що `ResourcePoolSpec.max(row)` бачить лише `characteristics`. Варіанти: (а) передавати feats у `max` (ядро, M); (б) при купівлі/скасуванні таланту `planPurchase` пише `characteristics.fortuneBonus` (WFRP-локально, S+, але це денормалізація). Рекомендую (б), бо undo вже є. Розблоковує fortune-s-favour. Об'єднати з CORR-1 в одну `wfrpSheetStat`.
- **DT-1 (S)** — earn-ендевор отримує `params.criminal?: true` (перемикач в UI ендевору). `wfrpDowntimeMod.coinsMult?: 2` (лише `earn`) множить монети при успіху й `criminal` (`endeavours.ts:216-230`). Розблоковує lawless-earner.
- **EXCL-1 (S)** — `wfrpTalent 'magicResistance'`. `planPurchase` відмовляє в Channelling (skill) і в талантах із `wfrpSpellList`/`wfrpSpellPick` (і навпаки — у Magic Resistance, якщо вони вже є). Канон p116/p121 має те саме виключення для Bless/Invoke, тож можна узагальнити. Розблоковує spell-ward.

## 3. Підсумок групи

| стан | FULL | PARTIAL | NONE | NARR | знаменник |
|---|---|---|---|---|---|
| зараз | 0 | 14 | 13 | 32 | 27 |
| (а) лише D, чесно (9 нечесних NARR → у знаменник) | 2 | 13 | 19 | 25 | 34 |
| (а′) лише D, а NARR знімати, лише коли механіка готова | 2 | 13 | 11 | 33 | 26 |
| (б) D + усі S (UNITS-1, TG-1, CAST-1, DT-1, EXCL-1, CORR-1) | 10 | 14 | 10 | 25 | 34 |
| (б+) (б) + ADV-1 (M, 11 рядків) | 21 | 4 | 9 | 25 | 34 |
| (в) усе (+ SIT-1, ONCE-1, SPELL-1/2, CAST-2, DARK-1, RES-1, контент Forge-Fathers) | 33 | 1 | 0 | 25 | 34 |

- D сьогодні: saddle-hardened → F, simmering-fury → F (опис до канону), always-ready і roadside-brewer → NARR (ключ ONCE хибний). Artist ×4 мають баг `sl:1` замість `advantage`: виправити зараз, але це лишається P до ADV-1. Якщо рахувати чесно, ще 8 NARR → NONE (dutiful-aide, face-changer, jack-of-repairs, lawless-earner, memory-palace, minor-gift, tongue-for-tongues, wild-spark).
- У (в) лишається P лише jack-of-repairs: «Trade як Basic при ремонті» не реалізовано. Forge-Fathers: якщо рядок прибрати, то 58 рядків і F 32.
- **Рекомендація.**
  - **11c-1:** усі D + S-пакет (UNITS-1, CAST-1, CORR-1, DT-1, EXCL-1, TG-1) + **ADV-1**. Найкраще співвідношення: одна M-механіка дає 11 F. Група переходить 0 → 21 F, NONE 9.
  - **11c-2:** SPELL-1 (+ SPELL-2, якщо власник хоче F для minor-gift і виправити Lore Casting), ONCE-1, SIT-1 (спільно з групами A/B), RES-1 (разом із CORR-1 у `wfrpSheetStat`), CAST-2, DARK-1, рішення щодо Forge-Fathers.
  - NARR→NONE перемикати **у тому ж коміті**, що й механіку (варіант а′), щоб проміжні звіти не просідали. Але в звіті власнику показати чесне (а).
