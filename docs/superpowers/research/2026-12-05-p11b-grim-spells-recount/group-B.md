# Ч11b — перерахунок групи B (34 бойові PARTIAL-рядки Grim)

Дата: 2026-12-05, main `91ed7d118`. Код не змінювався. Джерела: `data/templates/grim-d100/spells.json`, `verdicts.json` → `grim-d100.spells`, валідатор `scripts/templates/systems/wfrp/spells.ts`, канон `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md`.

**Принцип.** Канон — еталон механіки. Атрибут лору (наприклад, Light: +IntB шкоди Undead) рахую лише тоді, коли його згадує опис Grim. Інакше це загальне правило лору, а не прогалина рядка. **FULL** означає, що рушій виконує механіку канону; дрібний флейвор можна лишити в `note`.

**Що рушій уже вміє (перевірено в коді, після 11a-1/11a-2):**
- `armourAp` рахує `metalAp`, а `nonMetalApAt` уже є (`systems/wfrp/rules/combat/participant.ts:156`). Але шкода заклять бере лише `apAt` (`magic/spell-damage.ts:163`), а `magic.ignore` знає тільки `ap|tbAp`.
- Перевірки `isFireSpell` (`spell-damage.ts:104`) і `wardRoll(target, rng, {magical, ranged})` існують.
- Тригер `kill` є (`lib/utils/abilities/schema/triggers.ts:62`). Бонус Hatred дає `setup.ts:129` (`HATRED_SL_BONUS`).
- Передачу Momentum через Leadership реалізовано (`server/battle/momentum-mutation.ts`, `mode: 'leadership'`). Sprint з Athletics — `combat/movement.ts:25`.
- Ворожі гранти, `flag noSpellcasting` (ядро `lib/utils/battle/common/spell-block.ts`) і `chooseOne` з grant-опціями валідатор пропускає.
- Зона: `systemTest` у тригері (`zone-fire.ts:243`), `move {by:'action'}`, `when` у ефектах тригера. `anchoredZone` працює через той самий `fireTrigger` (`spell/anchored-zone.ts:165`), **але валідатор WFRP не пускає його у `spellEffects`**.
- Шкода в зоні йде через загальний `applyEffect dealDamage`, без поглинання WFRP (TB/AP/локація).
- Фільтр цілі `excludeCreatureTypes`/`tags`/`sizes` (`lib/utils/spells/model/primitives.ts`). Умови `targetCreatureType`/`targetHasTag` (`schema/conditions.ts:97,119`).
- `attribute.perSl` рахується як `max(1, floor(sl/perSl))` (`magic/attribute.ts`). `levels` формул не приймає.
- `CREATURE_TRAITS = swarm|fly|painless|undead`, `TALENT_KINDS = ambidextrous|dualWielder|trickRider` (`rules/trait-kinds.ts`).

Тип: **D** — лише дані; **V** — лише вердикт; **E-x** — потрібна можливість x (§2). Колонка «після» — очікуваний вердикт.

## 1. Рядки

### 1.1 Броня за матеріалом, локація, ланцюг, варіанти

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| gilded-javelin | P `AR,LOC` | The Amber Spear p246: missile +8, ігнорує AP шкіри/хутра/луски, вибір локації, +1 Bleeding | ігнор лише м'якої AP; вибір локації; **дані:** бракує attribute `bleeding` (його немає взагалі), дальність `{formula:'s*3'}` | D + E-AR, E-LOC | F |
| forked-arc | P `AR,MC` | Coruscating Arc p249 = Chain Attack p243 з +10 і 1 Blinded: стрибок, якщо Wounds > TB, до найближчого в WPB ярдах, −1 Damage за стрибок, до WPB стрибків, +1 за 2 SL; Heavens ігнорує металеву AP | ланцюг; ігнор металевої AP. Blinded уже є | E-CHAIN, E-AR | F |
| ore-wrench | P `AR` | Transmutation of Chamon p253: +9, ігнорує TB і AP, Blinded/Deafened/Stunned на час дії, **+1 AP від золота, задуха (p169)** | **ключ неточний:** AR не потрібен (опис Grim: «ignoring armour»). Бракує ворожого гранту `wfrpArmour` +1 (дані) і задухи | D + E-SUF | F |
| elemental-exhale | P `COND` | Breath p243: ціль у 20+WPB ярдах, тест BS, ціль і всі в IB ярдах протиставляють Dodge; шкода WPB + варіант лору (Acid +4 і шкода броні; Cold +2, Fatigued, б'є останнім; Electricity +2, ігнорує металеву AP, Stunned; Fire +5 Ablaze; Poison +2 Poisoned; Smoke — дим і задуха) | варіант на вибір при касті; **дані:** шкода `wpb`, опір `systemTest dodge`. Cold-ініціатива й Smoke — `note` | D + E-VAR, E-AR | F (ризик P через Smoke) |
| cold-verdict | P `COND` | The Snow King's Judgement p228: 1d10+SL, ігнорує TB/AP; якщо ГМ вирішить, що ціль не слабка/боягузлива/брехлива, шкоду отримує кастер | варіант «відкат» (ціль = кастер), обирає ДМ або гравець. Шкода вже FULL | E-VAR | F |
| pinprick-doll | P `MC` | Curse of Crippling Pain p257: вибір локації. Тіло: +1 Fatigued і Hard Endurance, інакше Prone. Голова: Stunned і Average Endurance, інакше ще −SL Stunned. Кінцівка: як ампутація (p177). Наступне вколювання — дія + Channelling | варіант на вибір (кожен — свої attribute з `resist`); ампутація як ефект закляття. Повторне вколювання = повторний каст (`note`) | E-VAR, E-AMP | F |

### 1.2 Зони, центр, відкладений удар, аури

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| furnace-burst | P `MC` | Great Fires of U'Zhul p248: центральна ціль — +10 без AP, 2 Ablaze, Prone; інші в AoE — +5 без AP; щоразу наприкінці раунду в зоні — WPB+5 без AP і 1 Ablaze | окрема гілка для центральної цілі; шкода зони з поглинанням WFRP. **Ключ:** не MC, а CENTRE/ZONE_DMG | E-CTR, E-ZDMG | F |
| carrion-cloud | P `ZMOVE` | Flock of Doom p246: щоразу наприкінці раунду удар Damage 7 у голову і 1 Blinded у зоні; дією та Average Charm Animal можна перемістити зграю | **дані:** прибрати шкоду при касті (у каноні її немає), шкода — в `onTurnEnd`. Рушій: шкода зони з TB і AP голови; `move {by:'action'}` з тестом | D + E-ZDMG, E-ZMOVE | F |
| falling-star | P `DT` | Comet of Casandora p249: зона 2×WPB ярдів, удар наприкінці наступного раунду; тест BS (−3) або Lore (+2) зсуває точку на WPB ярдів за SL, провал — ГМ зсуває на 1d10 | відкладений удар по зоні; **дані:** `size {formula:'wpb*6'}`. Зсув — частина тієї ж можливості (мінімум — вибір клітинки при спрацюванні) | D + E-DELAY | F |
| cleansing-burn | P `SUSTAIN_CHANNEL` | Purge p249: +SL Ablaze істотам в AoE, WPB раундів; підтримка дією + Channelling, Endurance кожні 30 хв; випалює порчу в предметах | `perSl:1` і зона вже є. Підтримка понад тривалість — це випалювання порчі (поза боєм, час визначає ГМ) | E-SUS (або V із `note`) | F |
| soil-vigour | P `COND` | Earthblood p250: AoE навколо кастера WPB ярдів, WPB раундів; живі істоти, що торкаються землі, лікують WPB на початку **кожного** раунду | зараз одне лікування при касті. Потрібна аура `anchoredZone` (союзники, `onTurnStart heal {formula:'wpb'}`, `when not targetHasTag undead/construct`). «Торкається землі» — `note` (літуни) | E-AURA | F |
| scale-mirage | P `AURA_LIGHT_BLIND` | Glittering Robe p253: світло, +2 AP скрізь; вороги в Engaged — Challenging Endurance, інакше 1 Blinded | **дані (баг):** `duration.rounds: 3` → `{formula:'wpb'}`; аура 5 фт `onTurnStart systemTest endurance` → `blinded` | D + E-AURA | F |
| briar-thicket | P `TEST_TO_AVOID` | Forest of Thorns p251: хто йде через зону пішки — Hard Athletics, провал → 1 Bleeding + 1 Entangled (Str = WP кастера); після кінця — звичайні кущі | **дані:** прибрати attribute при касті (у каноні його немає); `onEnter`/`onMove` з `systemTest {athletics, hard}`. Рушій: сила Entangled у `applyCondition` зони | D + E-ZSTR | F |
| overhead-bastion | P `WARD_FROM_OUTSIDE` | Dome p244: AoE WPB ярдів, WPB раундів; хто всередині — Ward 6+ проти Magical або дистанційних атак **ззовні** купола | зараз грант тим, хто в області при касті. Потрібні зона, що дає Ward усім усередині, і перевірка «нападник поза зоною» у `wardRoll` | E-ZWARD | F |

### 1.3 Гранти, тригери, погляд, тести

| slug | зараз | канон | чого бракує | тип | після |
|---|---|---|---|---|---|
| gloom-sight | P `SENSE` | Dark Vision p243 → риса p357: бачить у темряві як удень, IB раундів | рушій читає `sense darkvision` так само, як риси юнітів (`traits/recipes.ts:166`). Дальність — до максимуму схеми | V (+D дальність) | F |
| lattice-snare | P `IMM` | Net of Amyntok p252: Bestial імунні | `targeting.filter.excludeCreatureTypes: ['Beasts']`. Решта (lock, endTest int, Move=0) уже є | D | F |
| flare-flash | P `FACE` | Blinding Light p251: усі, хто дивиться на тебе в WPB ярдах, — 3 Blinded (крім Arcane Magic (Light)) | **дані:** коло навколо себе, дальність `{formula:'wpb*3'}`, `maxTargets` максимум. «Хто дивиться» гравець обирає сам при виборі цілей, плюс `note`: напрямку погляду в рушії немає, як і в правилах сітки WFRP | D | F |
| blinding-standard | P `FACE` | Blazing Sun p224: усі не-міrmідіанці, що дивляться на тебе, — 1 Blinded, +1 Blinded за кожні +2 SL | **розбіжність:** опис Grim каже «+1 ціль за 2 SL» — це вже робить оверкаст молитви; канон — +1 рівень. Дані: коло навколо себе (як flare-flash). Рушій: `levels` = `1+floor(sl/2)` | D + E-ATTRSL | F |
| spellward-shout | P `SD-RANGE` | Heed Not the Witch p226: −2 SL до тесту касту всіх заклять, що цілять у будь-кого чи будь-куди в AoE FB ярдів навколо кастера | у `wfrpCastMod` немає `rangeFt` (у `wfrpTestMod` є з 11a-1); `target` має покривати всіх, не лише союзників | E-CASTAURA | F |
| spirit-pyre | P `COND` | Soulfire p227: 1d10 без TB/AP усім в AoE FB ярдів; Daemon/Undead ще й Ablaze; +1 Wound за SL проти орків/гоблінів/нежиті/Хаосу | `when targetHasTag` з `applyCondition ablaze` і `dealDamage {sl}` у `spellEffects` WFRP (зараз валідатор не пускає `when`) | E-TAG | F |
| hate-the-wicked | P `KILL_TRIGGER` | Vanquish the Unrighteous p227: Hatred до груп FB раундів; після вбивства такого ворога Hatred дає +2 SL замість +1 | позначка на гранті після `kill` члена групи; `setup.ts` бере 2 замість `HATRED_SL_BONUS` | E-KILL | F |
| brow-blaze | P `WAR_LEADER` | Crown of Flame p248: War Leader (p128: союзники, на яких ти вплинув Leadership, тестують страх твоєю Leadership замість Cool), Fear 1 (+1 за 2 SL), +1 SL Channelling і Casting | талант War Leader: дата-грант + читання в тесті страху. Fear `{cast}`, castMod і testMod уже є | E-WL | F |
| betrayal-whisper | P `ADVANTAGE_PASS` | Treason of Tzeentch p260: Animosity (Allies); не можуть передавати перевагу союзникам (у WFRP5 — Momentum через Leadership); на криті в атаці — Hard Cool, інакше б'ють найближчого союзника | **дані-хак:** Animosity зараз виписана як 6 ворожих груп; потрібна група «власні союзники». Блок `mode:'leadership'` для носія. Перенаправлення криту | E-MOM, E-ALLYGRP, E-CRITRED | F (без CRITRED — P) |
| reaper-blade | P `UNDEAD_ADVANTAGE` | Scythe of Shyish p247: Magical алебарда SB+WPB+4; Undead-вороги в Engaged із тобою не отримують Advantage | заборона Advantage для атакувальника з тегом `undead` проти носія (Momentum і Fear дають Advantage, p168/p183) | E-ADV | F |
| feral-surge | P `SK_BAN` | Wyssan's Wildform p246: +1 Move, +30 S/T, Belligerent, Bite SB+1, Fear 1, Frenzy, Magical, Striding Gait (Woodland); без навичок Language і Lore | **дані:** каст = Language (Magick) p235, тож бан = `flag noSpellcasting` у гранті (дозволено). Lore-тести в бою й Striding Gait — `note`. Рушій: риса Belligerent (імунітет до Fear, поки є Momentum) | D + E-BEL | F |
| stag-leap | P `NARR` | Leaping Stag p227: +1 Move, +1 Strong Legs (p127: на Athletics для спринту чи стрибка бери SL або одиниці кидка), автоуспіх стрибків | **ключ неточний:** спринт у рушії є (`movement.ts:25`). Потрібен талант `strongLegs` у `sprintYards`. Стрибків у рушії немає → `note` | E-TAL | F |
| gentle-beast | P `SIZE` | Animal Friend p240: Bestial **менший за тебе**, довіряє як другові, 1 год | фільтр розміру відносно кастера. Як наближення — `sizes.max: 'small'` (хибно для кастера-халфлінга) | E-SIZE (або D з `note`) | F |
| soul-draw | P `MC` | Caress of Laniph p247: +6, без TB/AP; за кожні 2 Wounds −1 max Wounds і +1 SL у пул ченелінгу | райдер: `floor(wounds/2)` у `channelledSl` кастера (`magic/channel.ts:62`). **Ключ:** не MC, а CHANNEL_POOL | E-CHAN | F |
| cinder-mantle | P `DAMAGE_TYPE_WARD` | Aqshy's Aegis p248: імунітет до немагічного вогню, ігнорує Ablaze, Ward 7+ проти **магічного вогню** | Ward зараз проти всієї магії (завищено). `vs.fire` через `isFireSpell` і вогняне дихання | E-WARD | F |
| static-cage | P `AP_MATERIAL` | Cerulean Shield p249: +3 AP на всі локації проти металевої зброї; хто б'є металевою зброєю ближнього бою — 6 шкоди в руку | **дані неправильні:** зараз Ward 6+ проти дистанційних (такого в каноні немає). Потрібні матеріал зброї, AP із фільтром і шкода у відповідь | E-MAT | F |
| temper-bands | P `OVERCAST` | Enchant Weapon p253: одна немагічна зброя в 1 ярді: +WPB шкоди, Magical, Unbreakable; +1 якість або −1 вада за кожні +3 SL | вибір якостей за SL при касті. **Дані:** ціль — союзник у межах 1 ярда, не лише self | D + E-PICK | F |
| throttling-dark | P `SUFFOCATE` | Choking Shadows p254: 1 Fatigued, не говорить, задуха (p169: −1 Wound за раунд; на 0 — Unconscious, смерть через TB раундів) | ефект задухи. Fatigued і `noSpellcasting` уже є | E-SUF | F |
| frostbite-bolt | P `STOP_BLEEDING` | Winter's Bite p228: сокира Magical, +SL шкоди, Fatigued; вражені втрачають Bleeding, атаки сокирою не завдають Bleeding | на влучанні знімати `bleeding` з цілі й блокувати Bleeding від цієї зброї | E-ONHIT | F |
| even-handed-blade | P `NARR` | Sword of Justice p229: меч ігнорує AP і Magical; вражені злочинці (за рішенням ГМ) — Average Endurance, інакше Unconscious щонайменше FB раундів | тест на влучанні → стан. «Злочинець» — позначка ДМа на учаснику (тег) | E-ONHIT (+тег від ДМа) | F (ризик P без позначки) |

## 2. Можливості рушія

| id | рядки → F | що є сьогодні | мінімальний дизайн | розмір |
|---|---|---|---|---|
| **E-AR** | gilded-javelin, forked-arc, elemental-exhale (усі разом з іншими) | `metalAp`, `nonMetalApAt` (`combat/participant.ts:156`), `ARMOUR_KINDS soft/mail/plate`; `ignoredOf` (`magic/spell-damage.ts:107`) | `magic.ignore` += `'metalAp' \| 'softAp'`. У `wfrpSoakSpellDamage` AP = `nonMetalApAt` або `metalAp` (м'яка = `ap − metalAp`). Варіант VAR може ставити свій `ignore` | S |
| **E-LOC** | gilded-javelin | `locationRules`/`calledLocation` для атак (`resolve-attack/setup.ts`) | `magic.chooseLocation: true`: клієнт шле локацію в payload касту, `soakSpellDamage` бере її замість кидка | S |
| **E-CHAIN** | forked-arc | — | `magic.chain { leapYards: formula, maxLeaps: formula, perSl: 2, drop: 1 }`: після шкоди, якщо Wounds > TB, наступна ціль — найближчий ворог у межах leapYards від попередньої; шкода −drop за стрибок; кожен стрибок проходить звичайний `soakSpellDamage` і attribute | M |
| **E-VAR** | cold-verdict, elemental-exhale (+AR), pinprick-doll (+AMP) | `chooseOne` (лише окремі ефекти), `CastTestBody` з вибором оверкасту | `magic.variants[] ≤ 6 { id, label, damageBonus?, damage?, attribute?, ignore?, target?: 'self' }`; вибір при касті (як оверкаст), застосовується в `spellPower`/`soak`/`wfrpLoreAttribute`. Валідатор і редактор | M |
| **E-AMP** | pinprick-doll | ампутація в крит-ефектах (`combat/crit-effect.ts`) | `wfrpCrit { op: 'inflict', effect: 'amputated', location }` у `body-effects.ts` | S |
| **E-CTR** | furnace-burst (+ZDMG) | `targeting.template`, `dealDamage` один на всіх | `magic.primary { damageBonus, attribute }` для першої (центральної) цілі шаблону; решта бере базові значення | S–M |
| **E-ZDMG** | furnace-burst, carrion-cloud | шкода зони через загальний `applyEffect` (без TB/AP), `zone-fire.ts` | хук `magic.soakZoneDamage` (як `soakSpellDamage`): `dealDamage` тригера зони з `ignore`, `location?: 'head'`, `amount {formula}` від кастера проходить TB/AP і Ward цілі | S–M |
| **E-ZMOVE** | carrion-cloud | `zone.move { feet, by: 'action' }` | `move.test { test, difficulty }`: переміщення зони — лише після успішного тесту кастера (`resistTest` або тест носія) | S |
| **E-DELAY** | falling-star | `pendingHits` (d20, на цілях; `spell/pending-hits.ts`) | `magic.delayed { rounds: 1 }`: каст ставить відкладену зону (клітинка, розмір). Наприкінці наступного раунду кастер може зсунути центр (тест → WPB ярдів за SL; провал — 1d10 у випадковий бік), далі звичайна шкода й attribute по всіх у зоні | M–L |
| **E-SUS** | cleansing-burn | концентрація ядра (d20) | `zone.sustain { test: 'channelling' }`: дія кастера з тестом продовжує зону на раунд, провал її знімає. Інакше — чесне V із `note` | M |
| **E-AURA** | soil-vigour, scale-mirage | `anchoredZone` + `fireTrigger` (зокрема `systemTest`, `when`) | валідатор WFRP пускає `anchoredZone` у `spellEffects` (кастер-носій, `radiusFeet ≥ 5`); перевірити формулу `heal` від власника зони й тривалість `{formula}` | S |
| **E-ZSTR** | briar-thicket | `attribute.strength` (лише при касті) | `applyCondition.strength {formula}` у тригері зони, від кастера, для `entangled` | S |
| **E-ZWARD** | overhead-bastion | `wfrpWard vs`, `wardRoll` (`collectModifiers`), шаблонні зони | зона дає грант усім усередині (`zone.grants: ability`). `wardRoll` отримує позицію нападника, а `vs.fromOutside` діє, лише якщо нападник поза зоною, що дала Ward | M |
| **E-ATTRSL** | blinding-standard | `perSl` = `max(1, floor(sl/perSl))` | `attribute.levels` приймає `{cast: '1+floor(sl/2)'}` (як `CastValueSchema`), клемп 1..6 | S |
| **E-CASTAURA** | spellward-shout | `wfrpCastMod {direction, target}`; аура `rangeFt` у `wfrpTestMod` (11a-1) | `wfrpCastMod.rangeFt` + `target: 'all'`; `cast-mod.ts` фільтрує за відстанню цілі касту від носія (без мапи діє, як і тестова аура) | S |
| **E-TAG** | spirit-pyre | `when` + `targetHasTag`/`targetCreatureType` у ядрі; дозволено в тригерах зон | валідатор WFRP пускає `when` у `spellEffects` з `dealDamage` (формула з `sl`) і `applyCondition`; перевірити, що `sl` доступний у формулі ефекту заклинання поза грантом | S |
| **E-KILL** | hate-the-wicked | тригер `kill`, `hatesTarget`, `HATRED_SL_BONUS` | `wfrpPassion.slAfterKill: 2`: подія `kill`, де жертва `inGroup(group)`, ставить прапорець на активний ефект; `setup.ts` бере 2 SL | S |
| **E-WL** | brow-blaze | Leadership-передача Momentum, тест страху (`traits/fear.ts`, `psych-test.ts`) | `TALENT_KINDS += 'warLeader'` + дозвіл у гранті. Передача Leadership пише союзнику `fearTestBy: id`; тест страху бере Leadership носія, поки той не Broken/Unconscious/Afraid | S–M |
| **E-MOM** | betrayal-whisper | `momentum-mutation.ts` (`mode: 'leadership'`) | `wfrpNoMomentumTransfer` (грант): мутація відхиляє передачу носієві | S |
| **E-ALLYGRP** | betrayal-whisper | `GROUP_PASSIONS`, `inGroup` | спецгрупа `@allies` для `wfrpPassion` = сторона носія | S |
| **E-CRITRED** | betrayal-whisper | реакції на крит (`magic/crit-reaction.ts`, `wfrpOnCritTaken`) | `wfrpOnCritInflicted { test: cool, difficulty: hard, onFail: 'redirectNearestAlly' }`: у ближньому бою крит переходить на найближчого союзника нападника | M |
| **E-ADV** | reaper-blade | Momentum → Advantage (p168), Fear → Advantage | `wfrpDenyAdvantage { attackerTags: ['undead'] }` на носії: у `setup.ts` атакувальник із тегом не отримує Advantage проти носія | S |
| **E-BEL** | feral-surge | `CREATURE_TRAITS`, `isAfraid`/`withMomentum` | риса `belligerent`: імунітет до Fear, поки `hasMomentum` | S |
| **E-TAL** | stag-leap | `sprintYards` (`combat/movement.ts:25`) | `TALENT_KINDS += 'strongLegs'`: `sprintYards` бере `max(SL, одиниці кидка)` | S |
| **E-SIZE** | gentle-beast | `filter.sizes {min,max}` (статичні) | `sizes.max: 'belowCaster'`, порівняння з розміром кастера (`wfrpSize`/`size.ts`) | S |
| **E-CHAN** | soul-draw | `channelledSl` (`magic/channel.ts`) | райдер `wfrpChannelGain { perWounds: 2 }` після шкоди закляття: додає `floor(wounds/2)` у пул кастера | S |
| **E-WARD** | cinder-mantle | `wardRoll(..., {magical, ranged})`, `isFireSpell` | `wfrpWard.vs.fire`; шкода заклять передає `fire: isFireSpell(...)`, вогняне дихання (`breath: 'fire'`) — теж | S |
| **E-MAT** | static-cage | `metalAp` лише для броні; зброя без матеріалу | `metal` зброї — похідне з групи чи якостей (не metal: unarmed, атаки рис, палиці; лук — так, стріли з металевим вістрям). `wfrpArmour.vs.metalWeapon` у `grantedApAt`; `wfrpRetaliate { damage: 6, location: 'arm', when: 'metalMelee' }` через `MitigateResult.attackerUpdate` (є з 11a-2) | M |
| **E-SUF** | throttling-dark, ore-wrench | `loseWounds` (`combat/direct-damage.ts`), хуки ходу (`conditions/spell-rules.ts`) | `wfrpSuffocate` у ворожому гранті: на початку ходу −1 Wound без TB/AP; на 0 — Unconscious і таймер смерті на TB раундів (`startDeathTimer`) | S |
| **E-ONHIT** | frostbite-bolt, even-handed-blade | `wfrpWeaponQuality` (`inflict` стану), `weapon-refs.ts` | `wfrpWeaponQuality.onHit { remove?: keys[], block?: keys[], test?: {test, difficulty, onFail: {condition, rounds}}, ifTag? }`, читає `resolve-attack` після влучання | S–M |
| **E-PICK** | temper-bands | `chooseOne` з grant-опціями, `QualityRef` | `wfrpWeaponQuality.pick { perSl: 3, from: QualityRef[] }`: вибір при касті, к-сть = `floor(sl/3)`, заморожується, як `{cast}` | S–M |

## 3. Підсумок

**34 рядки, усі можна довести до FULL** (betrayal-whisper — лише разом з E-CRITRED; elemental-exhale і even-handed-blade — з ризиком P).

- **Дані або вердикт без рушія → F: 3** — gloom-sight (V), lattice-snare (D), flare-flash (D). Ще 2 дотягуються з тією ж дешевою роботою: stag-leap (E-TAL, S) і cleansing-burn (V із `note`, якщо рев'ю погодиться; інакше E-SUS).
- **Одна S-можливість на рядок → F: 17** — ore-wrench і throttling-dark (SUF), soil-vigour і scale-mirage (AURA), briar-thicket (ZSTR), blinding-standard (ATTRSL), spellward-shout (CASTAURA), spirit-pyre (TAG), hate-the-wicked (KILL), reaper-blade (ADV), feral-surge (BEL), stag-leap (TAL), gentle-beast (SIZE), soul-draw (CHAN), cinder-mantle (WARD), frostbite-bolt (ONHIT), brow-blaze (WL, S–M).
- **Середні пакети → F: 11:**
  - E-VAR (+AR, +LOC, +AMP) — cold-verdict, pinprick-doll, elemental-exhale, gilded-javelin (4);
  - E-ZDMG + E-CTR + E-ZMOVE — furnace-burst, carrion-cloud (2);
  - E-CHAIN (+AR) — forked-arc;
  - E-PICK — temper-bands;
  - E-ZWARD — overhead-bastion;
  - E-MAT — static-cage;
  - E-ONHIT + тег — even-handed-blade.
- **Великі → F: 3** — falling-star (E-DELAY, M–L), cleansing-burn (E-SUS, M, якщо не V), betrayal-whisper (E-MOM + E-ALLYGRP + E-CRITRED; без CRITRED лишається P).
- **Лишаються P, якщо робити лише S-пакет:** furnace-burst, carrion-cloud, falling-star, forked-arc, gilded-javelin, elemental-exhale, cold-verdict, pinprick-doll, temper-bands, overhead-bastion, static-cage, betrayal-whisper, even-handed-blade, cleansing-burn (14).

**Прогноз внеску групи B:** дані + S-пакет ≈ **+20 FULL** (3 D/V + 17 S); з M-пакетами ≈ **+31**; усе ≈ **+34**. NONE група B не змінює: усі рядки вже PARTIAL.

**Виправлення даних, які варто зробити незалежно від рушія:** gilded-javelin (немає `bleeding`), static-cage (Ward замість AP — неправильна механіка), scale-mirage (тривалість 3 → WPB), carrion-cloud і briar-thicket (ефект при касті, якого немає в каноні), falling-star (розмір 2×WPB), betrayal-whisper (Animosity через 6 ворожих груп). Неточні ключі вердикту: ore-wrench (`AR` → `SUFFOCATE`), soul-draw (`MC` → `CHANNEL_POOL`), furnace-burst (`MC` → `CENTRE,ZONE_DMG`), stag-leap (`NARR` → `STRONG_LEGS`), blinding-standard (розбіжність опису Grim і канону: +1 ціль чи +1 Blinded за 2 SL).
