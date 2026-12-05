# Ч11a — перерахунок рядків заклинань Grim (ядро механік)

Дата: 2026-12-05. Гілка `feat/ability-coverage-p11a` (від main `2cf251fc0`). Код не змінювався.

Джерела: `pnpm content:coverage --template grim-d100` (зараз 252 = FULL 59 / PARTIAL 105 / NONE 59 / NARRATIVE 29, FULL 26,5 %, F+P 73,5 %), `verdicts.json` → `grim-d100.spells`, `data/templates/grim-d100/spells.json`, валідатор пакета `scripts/templates/systems/wfrp/spells.ts`, канон `~/Work/wfrp-extract/out/wfrp5/` (сторінки `pNNN`).

## 0. Що треба знати перед читанням

- **Як рахується вердикт.** `executionMode: manual` завжди дає NONE, незалежно від `verdicts.json` (`scripts/content/lib/classify.ts`). Тож кожен NONE-рядок потребує native-даних, а не лише нового вердикту.
- **Справжні ворота — валідатор пакета** (`scripts/templates/systems/wfrp/spells.ts`), а не схема ядра. Верхній рівень `spellEffects` пропускає лише `dealDamage`, `heal`, `flag sense`, `modifyStat` (характеристики, `speed`, `initiative`), `charm`, `grantAbility`, `summon`, `chooseOne` (лише summon/transform), `wfrpFortune` і райдери. Support-ефекти дозволені лише на `self`, `ally` або союзну область (**ворожий грант заборонено**), і support-закляття не може мати `attribute`. У гранті дозволені `wfrpArmour/Ward/Creature/Passion/Psychology`, `note`, `applyCondition`, `wfrpTalent` (лише `ambidextrous|dualWielder|trickRider`), `wfrpTestMod`, `wfrpCastMod`, `wfrpWeaponQuality`, `flag sense`, `emitLight`, `modifyStat`. `wfrpRegenerate`, `wfrpAttack`, `flag conditionImmunity` у гранті не пропускаються.
- **Що вже є в рушії (Ч1, Ч5, Ч6c, Ч9b, Ч10b):**
  - `magic.attribute` як список ≤4 станів із `levels`, `perSl` і `rounds` (число або `{formula}`) — `lib/utils/spells/model/schema.ts:70`, `systems/wfrp/rules/magic/attribute.ts`. Поле `endTest` є в схемі, але **рушій його не читає** (`attribute.ts` не передає його далі; `conditions/end-test.ts` бере лише `WFRP_CONDITION_REGISTRY[key].endTest`).
  - `resolution.kind: 'systemTest'` + `wfrpResistTest` (`systems/wfrp/rules/magic/resist-test.ts`): одна перевірка на ціль на все закляття (`onPass: none|half`).
  - Overcast arcane за всіма 5 вимірами (`systems/wfrp/rules/magic/overcast.ts` `OVERCAST_COLUMNS` = `tables.json` p236 один в один; `overcastExtension` → `lib/utils/battle/spell/cast/extension.ts`).
  - Overcast молитов **рахується, але не застосовується**: `prayerOvercast` (`magic/prayer-overcast.ts`) пишеться лише в `details`, а вибір виміру в UI вже є (`systems/wfrp/ui/battle/CastTestBody.tsx`, `choices.blessing`).
  - Тривалість `{formula}` (`engine/core/duration.ts`), змінні `ws…fel`, `wsb…fb` (`systems/wfrp/rules/ability-variables.ts`). **Змінної `sl` немає** (STATUS, Ч9b). Формули в гранті рахуються від носія.
  - Примітив зняття стану `reduceWfrpCondition(p, key, n|'all')` (`systems/wfrp/rules/conditions/apply.ts`); як ефект закляття його не виставлено.
  - Стани WFRP — це `ActiveEffect` з маркером `wfrp:<key>` (`catalog.ts:128`). Ядро `endEffect {match:{condition:'wfrp:bleeding'}}` їх знайшло б, але валідатор не пускає `endEffect` на верхній рівень.
  - `wfrpAttack` читає **лише збирання юніта** (`systems/wfrp/rules/traits/unit-build.ts`), а не рантайм: наданий укус не з'явиться як атака.
  - Порча — операції листа (`systems/wfrp/server/operations/corruption.ts`, `rules/corruption/*`). Хвороби й гнійні рани — лише в downtime (`rules/downtime/ailments.ts`, `AilmentKind = festering|disease|injury`). У бою є тільки лічильник `critWounds` і крит-ефекти (`combat/crit-effect.ts`).
  - `sheetEffect.duration` = `{ amount: 1..99, unit: minute|hour|day }` (`lib/utils/spells/model/utility-effects.ts`): без формули й без раундів, `modifiers` — лише `StaticEffectSchema` (без системних `wfrp*`). Жоден рядок Grim зараз `sheetEffect` не використовує.

## 1. Рядки

**Які ключі включено.** Ключі 11a: `MC`, `MC-ENDTEST`, `TT`, `SHEET_DURATION_FORMULA`, `OVERCAST`, `RT`, `CRIT`. Також споріднені ключі, які закриває та сама механіка: `TRAIT_GRANT`, `SL_SCALING`, `SD-SCALE` (формула або SL у значеннях гранту), `TM` (тест-моди й перекидання), `WQ` (грант зброї), `STAGED`, `ENTSTR`, `TEST_TO_AVOID`, `MOVE/IMM` (Net), `ADVANTAGE_STRIP`, `IMMUNITY_OVERRIDE`, `DUR` (owl-eyes), рядки зі станами під ключем `NARR` (deck-heave, throttling-dark) і три Boon-и без ключів.

**Які ключі не включено** (11b або пізніше): `COND` (cold-verdict, elemental-exhale, soil-vigour, spirit-pyre — тег або умова цілі), `AR`/`LOC` (матеріал броні — окрема механіка), `SM`, `TB`, `MAP_UTILITY`, `SENSOR_*`, `ITEM_EFFECT`, `FACE`, `DT`, `FP-*` та одиничні `INV/CHOICE/EXEC/RDR/EXA/SIZE/SENSE`.

Позначення типу: **D** — виражається даними вже сьогодні; **E** — потрібен рушій (номер можливості з §2); **V** — лише вердикт. Колонка «після» показує очікуваний вердикт, коли 11a закрито повністю.

### 1.1 MC — стани (кілька станів, рівні, тривалість, зняття)

| slug | зараз | канон (стор.) | чого бракує | тип | після |
|---|---|---|---|---|---|
| honeyed-surrender | P `MC-ENDTEST` | Acquiescence p260: тест Endurance на початку кожного раунду, провал — втрачає Move і Action | `endTest` не читається; канон — це «тест щораунду з провалом», а не зняття стану | E-A | F |
| warping-coil | P `MC-ENDTEST,CRIT` | Transformation of Tzeentch p260: Prone і безпорадний на WPB раундів; наприкінці раунду Endurance, провал — +1 Corruption | **ключ неточний:** тест не знімає стан, провал дає порчу. Потрібен тест щораунду з наслідком провалу + порча в бою | E-A, E-I | F |
| drowse-touch | N `MC` | Sleep p242: якщо ціль Prone — Unconscious, інакше Prone; прокидається від шуму чи поштовху | `unconscious` заборонено в attribute; немає гілки за станом цілі; немає зняття від шкоди | E-A | F |
| brine-lungs | P `STAGED` | Drowned Man's Face p222: Fatigued + утоплення FB раундів (у Grim: Stunned, коли спадає) | стан при закінченні (`then`) | E-A | F |
| binding-wrap | P `ENTSTR` | Entangle p244: Entangled із Силою = WP кастера | параметр сили Entangled | E-A | F |
| lattice-snare | P `MOVE,IMM` | Net of Amyntok p252: втрачає Move, +1 Stunned, якого не можна зняти; знімається тестом Int; Bestial імунні | override `endTest: 'int'`, `lock`, ворожий Move=0 (E-C), імунітет за тегом (11b) | E-A, E-C | P (IMM → 11b) |
| pinprick-doll | P `MC` | Curse of Crippling Pain p257: вибір локації (тіло — Fatigued + Hard Endurance або Prone; голова — Stunned + −SL ще; кінцівка — ампутація) | вибір варіанта attribute + тест на запис + ампутація | E-A | P |
| howling-skull | P `TB,RT` | Screaming Skull p259: лише не-Undead; поранені — Psychology або Broken | тест на запис «якщо поранено» (E-A); фільтр не-Undead — 11b | E-A | P (TB → 11b) |
| murk-bank | P `MC` | Mystifying Miasma p254: Blinded, Deafened, Fatigued на час дії; Move — Perception або Prone | **D:** attribute ×3 (зона вже вішає всі три); тест при русі — E-H | D + E-H | F |
| deck-heave | P `NARR` | Sea Legs p223: Blinded/Deafened/Fatigued FB раундів; Athletics, щоб рухатися, інакше Prone | **ключ неправильний:** не наратив, а тест при русі | E-H | F |
| pale-mending | P `MC` | Make Hale p257: лікує WPB, знімає 1 Fatigued і 1 Stunned | ефект зняття N рівнів стану | E-B | F |
| sear-seal | P `MC` | Cauterise p248: лікує 1, знімає всі Bleeding | зняття стану | E-B | F |
| vital-siphon | P `MC` | Steal Life p247: кастер втрачає всі Fatigued | зняття на собі | E-B | F |
| mending-surge | P `MC` | Regenerate p251: риса Regeneration на WPB раундів (Grim додає: −Bleeding/Fatigue) | `wfrpRegenerate` у гранті (рушій читає надані через `resolvedAbilitiesOf`, блокує лише валідатор) + зняття | E-C, E-B | F |
| rallying-embers | N `MC` | Flaming Hearts p248: союзники в FB ярдах втрачають усі Broken і Fatigued, можуть кинути Frenzy | зняття на союзній області (Frenzy за бажанням — примітка) | E-B | F |
| monk-fortitude | N `MC` | Anchorite's Endurance p226 (Grim): не відчуває болю, ігнорує штрафи станів FB раундів | **D:** грант `wfrpCreature painless` → P; прапорець «ігнорувати штрафи станів» | D + E-G | F |
| soothing-hush | N `MC` | Balm to a Wounded Mind p226: знімає психологію, потім глибокий сон, FB хвилин | зняття психологічних станів + сон (хвилини поза боєм) | E-B, E-A | P |
| cradle-relief | N `TM,MC` | Rhya's Succour p225: FB цілей знімають по 1 стану; хто чистий — +1 SL на наступний хід | зняття «будь-якого 1» + умовний +1 SL | E-B | P |
| shrug-it-off-boon | N `—` | Blessing of Recuperation p221: знімає 1 стан (крім соціальних) | зняття «будь-якого 1» + overcast благословення | E-B, E-E | F |
| furnace-burst | P `MC` | Great Fires of U'Zhul p248: центр — +10, 2 Ablaze, Prone; решта — +5; зона: WPB+5 шкоди + Ablaze щораунду | ефекти основної цілі окремо + шкода зони у WFRP; **ключ:** не MC, а CENTRE/ZONE_DMG | E (поза 11a) | P |
| falling-star | P `DT,MC` | Comet of Casandora p249: Ablaze + Prone, удар наприкінці наступного раунду | **D:** додати `prone` в attribute → лишається лише DT | D | P (DT) |
| carrion-cloud | P `ZMOVE,MC` | Flock of Doom p246: удар 7 у голову щораунду + Blinded у зоні; рух зони тестом Charm Animal | **D:** зона WPB раундів з Blinded (+ шкода зони, перевірити WFRP-шкоду в зоні); лишається ZMOVE з тестом | D | P (ZMOVE) |
| throttling-dark | P `NARR` | Choking Shadows p254: Fatigued, не може говорити, задихається | ворожий `noSpellcasting` (E-C); задуха не змодельована | E-C | P |
| forked-arc | P `AR,MC` | Coruscating Arc p249 = Chain Attack +10, 1 Blinded | **ключ неправильний:** Blinded уже є; бракує ланцюга (стрибок, якщо шкода > TB, −1 за стрибок) і AR | поза 11a | P |
| soul-draw | P `MC` | Caress of Laniph p247: −1 max Wounds за 2 шкоди, +1 SL у пул ченелінгу | **ключ неправильний:** max-Wounds уже є; бракує райдера пулу ченелінгу | дрібне E | P |
| spirit-whirl | P `MC,TB` | Purple Pall (B) p247: усім +1 Broken; Undead — ще +8 шкоди | фільтр за тегом на ефект, а не на ціль — 11b | 11b | P |
| shaft-turning | N `MC` | Arrow Shield p243: органічні снаряди знищуються в зоні | **ключ неправильний:** бар'єр для стрільби — 11b | 11b | N |
| dark-door | N `DT,MC` | Shadowstep p255: телепорт; суміжні вороги Surprised | DT (`teleportSelf` є з Ч8b) + Surprised суміжним — 11b/одиничні | 11b | N |

### 1.2 TT, TRAIT_GRANT, SL_SCALING, WQ — риси на час через `grantAbility`

| slug | зараз | канон (стор.) | чого бракує | тип | після |
|---|---|---|---|---|---|
| brow-blaze | N `TT` | Crown of Flame p248: War Leader, Fear 1 (+1 за 2 SL), +1 SL Channelling і Casting (лише Aqshy) | **D:** грант `wfrpPsychology fear 1` + `wfrpCastMod outgoing +1` + `wfrpTestMod channelling +1` → P; War Leader і масштаб від SL | D + E-D | P |
| cinder-mantle | N `TT` | Aqshy's Aegis p248: імунітет до звичайного вогню, ігнорує Ablaze, Ward 7+ проти магічного вогню | імунітет до стану WFRP; Ward і імунітет із фільтром за видом шкоди | E-C | F |
| fang-gift | N `TT` | Ulric (Grim): риси Bite і Weapon, атаки Magical FB раундів | `wfrpAttack` у рантаймі (зараз лише unit-build) + валідатор; Magical через `wfrpWeaponQuality` уже є | E-C | F |
| flicker-wreath | N `TT` | Distracting p244 → риса p358: −2 SL усім живим у TB ярдах | нова риса `distracting` (аура тест-моду для ворогів) | E-C | F |
| mirage-swirl | N `TT` | Treason of Tzeentch (A) p260: Distracting для тебе й союзників | те саме + союзна область | E-C | F |
| hate-the-wicked | N `TT` | Vanquish the Unrighteous p227: Hatred до груп на FB раундів; після вбивства +2 SL | **D:** грант `wfrpPassion hatred {group}` на союзну область → P; +2 SL після вбивства | D | P |
| radiant-zeal | N `TT` | Beacon of Righteous Virtue p226: союзники знімають Broken + Fearless; (Grim) вороги бояться | зняття Broken (E-B) + `conditionImmunity fear` у гранті (E-C) + Fear на собі | E-B, E-C | F |
| overhead-bastion | N `TT` | Dome p244: Ward 6+ проти магії та стрільби ззовні, зона WPB ярдів | фільтр Ward + риса, яку дає зона, «ззовні» | E-C | P |
| static-cage | N `TT` | Cerulean Shield p249: +3 AP проти металевої зброї; атакувальник металом — 6 шкоди в руку | AP із фільтром за матеріалом + шкода у відповідь | E-C | P |
| betrayal-whisper | N `TT` | Treason of Tzeentch (B) p260: Animosity (союзники), не передають Advantage, на криті — Hard Cool або б'ють союзника | ворожий грант + animosity до власних союзників + заборона передачі Advantage | E-C | P |
| steadfast-ranks | N `TT` | (Grim, Myrmidia) союзники отримують талант «муштри» | нового `TALENT_KINDS` немає | E (талант, поза 11a) | N |
| held-breath-boon | N `TT` | Blessing of Breath p221: не дихає, ігнорує задуху | **ключ неправильний:** задухи в рушії немає → NARRATIVE | V | NARR |
| winter-glare | P `ADVANTAGE_STRIP` | Hoarfrost's Chill p228: Fear + усі в області втрачають Advantage на початку раунду | аура зняття Advantage (`wfrpAdvantageDrain`) | E-K | F |
| reaper-mien | P `IMMUNITY_OVERRIDE` | (Morr, Grim) Fear, до якого Undead не імунні | `wfrpPsychology.ignoreImmunity` | E-K | F |
| feral-surge | P `TRAIT_GRANT,SK_BAN` | Wyssan's Wildform p246: +1 Move, +30 S/T, Belligerent, Bite SB+1, Fear 1, Frenzy, Magical; без Language/Lore | **D:** + `fear 1`, + `wfrpWeaponQuality magical`; Bite — E-C; заборона навичок лишається | D + E-C | P (SK_BAN) |
| light-fingers-boon | P `TRAIT_GRANT` | Ranald's Grace p225: +10 Ag, +10 Stealth, Catfall | Catfall (шкода від падіння) у бою не потрібна | V | F |
| owl-counsel | P `TRAIT_GRANT` | (Verena, Grim): +20 Int, таланти зору, залякування, нічного бачення | **D:** `wfrpTestMod perception +1`, `intimidate +1` | D | F |
| stalker-pelt | P `TRAIT_GRANT` | Hunter's Hide p246: +20 T, Acute Sense (нюх), Dark Vision, Fear 1 | **D:** `wfrpTestMod perception +1` | D | F |
| dread-mantle | P `SL_SCALING` | Terrifying p245: Terror 1, +1 за 3 SL | значення гранту від SL касту | E-D | F |
| menace-mantle | P `SL_SCALING` | Fearsome p244: Fear 1, +1 за 3 SL | те саме | E-D | F |
| dusk-shroud | P `SL_SCALING` | Purple Pall (A) p247: +WPB AP, Fear 1 (+1 за 2 SL), WPB раундів | **D (баг даних):** `duration.rounds: 3` → `{formula:'wpb'}`; AP = WPB — формула у `wfrpArmour`; Fear від SL | D + E-D | F |
| ribbon-guard | P `SD-SCALE` | (Grim) +WPB SL до розвіювання, WPB раундів | формула в `wfrpCastMod.sl` (зараз фіксовано 3) | E-D | F |
| claw-bloom | P `NARR,WQ` | Amber Talons p245: без рук Magical, шкода SB+4, 1 Bleeding, лазіння | **D:** `damage:'4', damageMode:'set'`; лазіння — примітка | D + V | F |
| frostbite-bolt | P `WQ` | (Ulric, Grim) сокира Magical, +SL шкоди, Fatigued | змінна `sl` у формулі гранту | E-D | F |
| conjured-edge | N `WQ` | Aethyric Arms p242: Magical зброя ближнього бою на вибір | **D:** грант `wfrpWeaponQuality melee damage:'4' set magical` (ручна зброя) → P; вибір зброї — `chooseOne` з грантами в опціях (є в ядрі, валідатор не пускає) | D + E-C | F |
| reaper-blade | N `WQ` | Scythe of Shyish p247: Magical алебарда SB+WPB+4; Undead без Advantage проти тебе | **D:** `damage:'wpb+4' set magical` + якості алебарди → P; Advantage для Undead | D | P |
| temper-bands | P `OVERCAST` | Enchant Weapon p253: +1 якість або −1 вада за кожні +3 SL | вибір якості, що залежить від SL | E-D | P |

### 1.3 OVERCAST, TM, RT — молитви, тести, опір

| slug | зараз | канон (стор.) | чого бракує | тип | після |
|---|---|---|---|---|---|
| clear-head, deft-fingers, hallowed-edge, iron-hide, keen-hand, light-foot, silver-tongue, stout-heart, strong-arm, sure-aim (`*-boon`, 10) | P `OVERCAST` | Blessings p221; overcast благословень p220: «+2 SL → +6 ярдів, або +1 ціль, або +6 раундів» | застосувати `prayerOvercast` до `CastExtension` | E-E | F ×10 |
| quick-wits-boon | N `—` | Blessing of Wit p221: +10 I, 6 раундів | **D:** `modifyStat initiative +10, 6 раундів` → P; далі E-E | D + E-E | F |
| second-chance-boon | N `TM` | Blessing of Fortune p221: перекидає наступний провалений тест | одноразове перекидання | E-F, E-E | F |
| cruel-cut-boon | N `CRIT` | Blessing of Savagery p221: наступний крит, який завдає ціль, — кинути двічі й узяти кращий | одноразове «краще з двох» на крит | E-F, E-E | F |
| honest-heart-boon | N `RT` | Blessing of Conscience p221: Cool, щоб порушити заборону божества | **ключ неправильний:** наслідок наративний | V | NARR |
| calm-mind | N `TM` | Clarity of Thought p251: ігнорує ментальні штрафи (Stunned, психологію), Int хвилин | прапорець ігнорування штрафів; тривалість `{formula:'int*6'}` уже можлива | E-G | F |
| snapped-laces-hex | N `TM` | Curse of Ill Fortune p257: −1 SL на всі тести, не можна витрачати Fortune | ворожий грант + `wfrpTestMod` на «всі тести» + прапорець «без Fortune» | E-C, E-G | F |
| unswayed-judge | N `TM` | Blind Justice p229: Perception бачить ілюзії, Intuition — брехню | **ключ неправильний:** наратив | V | NARR |
| pain-turned-sweet | N `RT` | From Pain, Pleasure p260: риса Painless; на отриманому криті — Average Endurance, інакше кидає зброю й безпорадний | **D:** грант `wfrpCreature painless` → P; тригер «отримав крит» + тест → наслідок | D + E-I | F |
| plague-mist | N `RT` | Miasma of Pestilence p259: аура WPB ярдів, Hard Endurance, інакше симптом Nausea; послідовники Нургла імунні | `anchoredZone` + `systemTest` у тригері зони; симптому Nausea немає | E-H | P |
| pack-frenzy | P `RT` | Fury's Call p224 (Grim): безкоштовний тест Frenzy + 1d10 (вибуховий) на першому влучанні | **ключ неправильний:** не опір, а тест Frenzy при гранті + райдер шкоди | поза 11a | P |

### 1.4 CRIT — крити, хвороби, порча

| slug | зараз | канон (стор.) | чого бракує | тип | після |
|---|---|---|---|---|---|
| cleansed-slate | N `CRIT` | Unblemished Innocence p226: −1 Corruption (за останню сесію), ще −1 за кожні +2 SL; фамбл — обом +1d10 | ефект порчі на листі цілі (поза боєм → `utility` + операція порчі) | E-I | F |
| mending-gleam | P `CRIT` | Healing Light p252: лікує IntB, знімає отрути; Very Hard Channelling — −1 Corruption | зняття `poisoned` (E-B) + порча з тестом (E-I) | E-B, E-I | F |
| draw-the-poison | N `CRIT` | Bitter Catharsis p226: знімає отруту чи хворобу; кастер отримує 1d10−FB за кожну | зняття `poisoned` + хвороба + шкода собі | E-B, E-I | F |
| gentle-hands | P `CRIT` | Rhya's Touch p225: лікує FB **або** лікує хворобу, ще ефект за кожні +2 SL | лікування хвороби | E-I | F |
| rotten-stream | P `CRIT` | Stream of Corruption p259: дихання, шкода TB, ігнорує AP; хто отримав > TB — Endurance, інакше Blood Rot | тест «якщо поранено» (E-A) + хвороба (E-I) | E-A, E-I | F |
| septic-bloom | N `CRIT` | Festering Inflammation p259: одна рана стає гнійною | ailment `festering` з бою на листі | E-I | F |
| merciful-tears | N `CRIT` | Shallya's Tears p226: молитва 10−FB раундів, лікує 1 крит, ще 1 за кожні +2 SL | зняття крит-ефекту; формула часу касту | E-I | F |
| reprieve | N `CRIT` | Stay Morr's Hand p223: на 0 Wounds — непритомний, але стабільний FB годин | стабілізація (заморозити `dyingRounds`) | E-I | F |
| cleansing-burn | P `CRIT` | Purge p249: +SL Ablaze; горить WPB раундів, підтримується Channelling; випалює порчу в предметах | **ключ неправильний:** порча стосується предметів (наратив). **D:** `perSl: 1` і зона WPB раундів; бракує підтримки ченелінгом | D | P |

### 1.5 SHEET_DURATION_FORMULA — utility-закляття (23)

Жоден із 23 рядків не має `sheetEffect`. Тривалість у каноні — характеристика × одиниця.

| slug | канон (стор.) | тривалість у каноні | модифікатори | після |
|---|---|---|---|---|
| age-mask | Glamour p257 | WPB годин | — | F |
| beastsense | Animal Instincts p227 | FB годин | Acute Sense, прокидання від загрози | P |
| borrowed-face | Doppelganger p254 | IntB хвилин | — | F |
| borrowed-mask | Trickster's Glamour p225 | FB хвилин | +1 ефект за 2 SL | F |
| charged-draught | Nostrum p256 | DexB годин | лікування + хвороба (E-I) | P |
| dreamless-cup | Nepenthe p256 | WPB годин | `askDm` | F |
| dry-cloak | (дрібне) | WPB годин | — | F |
| fading-memory | You Saw Nothing p225 | FB **раундів** | — | F |
| fang-and-feather-speech | Beast Tongue p246 | WP хвилин | +2 SL Animal Care/Charm Animal (`wfrpTestMod`) | F |
| frost-pelt | Pelt of the Winter Wolf p228 | FB годин | — | F |
| haunted-hearth | Haunting Horror p257 | WP днів | `askDm` | F |
| hearth-cheer | Goodwill p255 | WP хвилин | +1 SL Fel (аура) | F |
| hush-field | Silence p245 | WP хвилин | каст усередині складніший (бойова аура) | P |
| larder-keeping | Conserve p240 | WPB днів | — | F |
| last-whisper | Dying Words p247 | WPB **раундів** | `askDm` | F |
| loam-meal | Fare of the Land p250 | WPB днів | — | F |
| lost-flock-sight | Shepherd's Eye p256 | 10−IB хвилин (миттєво) | `askDm` | F |
| plain-veil | Mundane Aura p244 | WP хвилин | `noSpellcasting` | F |
| reforge-edge | Forge of Chamon p253 | WP хвилин | `askDm` | F |
| thought-slip | Mindslip p254 | Int хвилин | `askDm` | F |
| warding-knot | Protective Charm p256 | WPB днів | +2 SL до опору магії й порчі (`wfrpTestMod`) | F |
| weight-shift | Feather of Lead p253 | WPB **раундів** | Overburdened ±2 | F |
| witness-aura | As Verena Is My Witness p229 | FB **раундів** | — | F |

### 1.6 Рядки, що виправляються даними без рушія

- **→ FULL (дані + вердикт):** claw-bloom, owl-counsel, stalker-pelt, light-fingers-boon (лише вердикт), owl-eyes. Owl-eyes — Part the Branches p256: тривалість Initiative хвилин; `{formula:'i*6'}` з Ч5 уже працює. Кандидат — ore-wrench (Fool's Gold, варіант B, p253: дані вже повні — ignore TB+AP, 3 стани на WPB раундів; бракує лише +1 AP від золота).
- **NONE → PARTIAL (manual → native):** quick-wits-boon, brow-blaze, hate-the-wicked, monk-fortitude, pain-turned-sweet, conjured-edge, reaper-blade (7).
- **PARTIAL лишається PARTIAL, але дані точніші:** dusk-shroud (тривалість 3 → WPB), falling-star (+prone), murk-bank (attribute ×3), carrion-cloud (зона), cleansing-burn (`perSl` + зона), feral-surge (+fear, +magical).
- **→ NARRATIVE (лише вердикт):** honest-heart-boon, held-breath-boon, unswayed-judge.

## 2. Можливості рушія

Кількість означає рядки, які стають FULL саме завдяки цій можливості; кількість з `+` — ще рядки, де вона потрібна, але не достатня.

| # | Можливість | Рядки | Що є сьогодні | Мінімальний дизайн |
|---|---|---|---|---|
| **E-J** | Тривалість `sheetEffect` формулою + `wfrp*` у `modifiers` | **20** +3 | `utility-effects.ts` (лише фіксоване `amount`), `castUtilityFor`, `lib/utils/characters/sheet-effects/*` | `duration.amount: number \| {formula}`, рахується при касті від змінних кастера (`variableNamesOf(composition)`) і клемпиться 1..99. Одиниця `round` → `ceil(n/6)` хвилин годинника. `modifiers` приймають `StaticEffect \| SystemEffect` зі `static: true` (`wfrpTestMod`). Перевірити, що `to-active.ts` несе їх у бій і що тести листа їх читають |
| **E-E** | Overcast молитов (blessing і miracle) | **10** +4 | `prayer-overcast.ts`, `BLESSING_OVERCAST`, вибір у `CastTestBody.tsx`, `extension.ts` | У `wfrpCastTest` для `canon && prayer` віддавати `extension`: steps = ⌊SL/2⌋. Blessing — увесь бюджет іде в обраний вимір (`rangeMul = 1+steps`, бо база 6 ярдів = +6 ярдів за крок; `extraTargets = steps`; `durationMul = 1+steps`). Miracle — «+початкове значення» = ті самі множники (`extraTargets = steps × maxTargets`). `declared`/`actual` не потрібні (вибір після кидка). `Instant` і `You` не розширюються |
| **E-A** | Записи `attribute` v2 (MC) | **6** +4 | `AttributeEntrySchema`, `wfrpLoreAttribute`, `conditions/end-test.ts`, `reduceWfrpCondition` | Поля запису: `endTest` (runtime: ключ пишеться на ефект стану й читається в `attemptWfrpConditionEnd` замість канонічного), `lock: true` (не знімається, поки триває), `roundTest { test, difficulty?, at: 'roundStart'\|'roundEnd', onFail: 'skipTurn'\|{condition}\|{corruption:n} }`, `resist { test, difficulty?, when?: 'wounded' }` (тест перед накладанням одного запису, окремо від `resolution`), `then { condition, levels }` (при закінченні), `strength { formula }` (Entangled), `ifState { prone: … }` + `unconscious` з `rounds`, `breakOnDamage`. Валідатор пакета дозволяє ці ключі |
| **E-B** | Зняття станів WFRP ефектом закляття | **9** +3 | `reduceWfrpCondition`, маркер `wfrp:<key>`, ядро `endEffect` | Системний spell-ефект `wfrpCleanse { conditions: key[] \| 'any' \| 'psychology', levels: n \| 'all', target: self \| targets }`; `'any'` знімає найгірший (або вибір ДМа). Читає WFRP-каст після успіху (як `wfrpFortune`). Валідатор: support без тривалості, цілі self/ally/союзна область, сумісний із `heal` |
| **E-C** | Розширення грантів (риси й вороги) | **8** +6 | `grantAbility`, `GRANT_TRAIT_KINDS`, `traits/read.ts` через `resolvedAbilitiesOf`, ворожий носій уже в ядрі (abilities.md, Ч7b) | Валідатор: `wfrpRegenerate`, `flag conditionImmunity`, ворожі цілі для гранту (`enemy`/ворожа область, тоді гранту без `attribute`), `chooseOne` з грантами. Рушій: `wfrpAttack` у рантаймі (`extract-attacks.ts` читає надані трейти, як уже читає `wfrpWeaponQuality`); риса `distracting` у `CREATURE_TRAITS` (аура −2 SL на живих у TB ярдах, не стакається); `conditionImmunity` з ключами WFRP читає `applyWfrpConditionTo`; фільтр `vs?: { magical?, damageType?, ranged?, material? }` на `wfrpWard`/`wfrpArmour`; ворожий `modifyStat speed` (Move = 0) |
| **E-D** | SL і формули у значеннях гранту | **5** +3 | Формули рахуються від носія; `sl` немає | Змінна `sl` (SL касту) у контексті формул при застосуванні заклинання, заморожується в гранті при касті. `wfrpPsychology.value`, `wfrpArmour.*`, `wfrpCastMod.sl`, `wfrpWeaponQuality.damage` приймають `number \| {formula}` (напр. `'1+floor(sl/3)'`, `'wpb'`). Рахується один раз при гранті від кастера, як `rounds` |
| **E-I** | Крити, хвороби, порча з бою | **10** +2 | `rules/corruption/*` + `server/operations/corruption.ts` (лист), `downtime/ailments.ts` (festering/disease), `critWounds` і `crit-effect.ts` (бій) | Три системні spell-ефекти: `wfrpCorruption { delta: ±n, perSl? }` (у бою — запис у `battleData` → застосувати операцією порчі після бою або одразу для персонажа; поза боєм — `utility`); `wfrpAilment { kind: festering\|disease, op: inflict\|cure, test? }` (бій пише відкладений ailment у лист); `wfrpCrit { op: healOne\|stabilise, perSl? }` + тригер «отримав крит» для умовного тесту. Хвороби в бою лише записуються, не тікають |
| **E-H** | Тест системи в тригерах зон і при русі | **3** +2 | `ZoneTriggerSchema.save` (лише d20), `onMove`/`onTurnStart` (Ч8a), `anchoredZone` | `ZoneTrigger.systemTest { test, difficulty }` поряд із `save`: провал → `effects` (стани WFRP через `applyCondition`). Для «тест, щоб рухатися» — грант із тригером `moveStart` + той самий тест (deck-heave, Net) |
| **E-G** | Глобальні тест-моди | **3** | `wfrpTestMod` (лише конкретна навичка), `selfTestMod`/`selfModes` у `conditions/test-mod.ts` | `wfrpTestMod.test: '*'` (усі тести); прапорець `wfrpNoFortune`; `wfrpIgnoreConditionMods { scope: 'all'\|'mental' }` — `selfTestMod`/`selfSlMod` пропускають штрафи станів (mental = Stunned, Broken, психологія) |
| **E-F** | Одноразові перекидання | **2** | Fortune-перекидання в `percentile/*`, `fortuneTemp` | `wfrpReroll { on: 'failedTest'\|'critInflicted', mode: 'reroll'\|'keepBetter', uses: 1 }` у гранті з тривалістю; витрачається читачем тесту або крит-таблиці |
| **E-K** | Дрібні WFRP-ефекти | **2** | `wfrpPsychology`, `traits/fear.ts`, Advantage у `combat/momentum.ts` | `wfrpPsychology.ignoreImmunity: ['undead']`; аура `wfrpAdvantageDrain { rangeYards }` на початку раунду |

Порядок за віддачею: E-J (20) → E-E (10–14) → E-I (10) → E-B (9) → E-C (8) → E-A (6) → E-D (5) → E-H/E-G (по 3) → E-F/E-K (по 2). E-A, E-B, E-H і E-C спираються на ті самі примітиви (`applyWfrpConditionTo`, `reduceWfrpCondition`, `wfrpResistTest`): нової «мови ефектів» не потрібно.

## 3. Прогноз

Якщо 11a закрито повністю (усі E-* + дані §1.6 + вердикти):

| | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз | 59 | 105 | 59 | 29 | 26,5 | 73,5 |
| після 11a | **136** | **58** | **26** | **32** | **61,8** | **88,2** |

Знаменник після 11a = 220. Ціль — FULL ≥ 176 і NONE ≤ 10 (F+P > 95 %). **Після 11a бракує +40 FULL і −16 NONE.**

**Межа 11b** (SM: 7 P + 3 N; TB: 5 N + spirit-whirl, howling-skull, spirit-pyre; utility: MAP_UTILITY 5, SENSOR 2, ITEM 2, DM_RESOLUTION 1, залишок SDF 3) — **≈ +31 FULL**, якщо все стане FULL. Тоді FULL 167 (75,9 %), NONE 18, F+P 91,8 %. **11a + 11b не досягають цілі** — бракує ще ≈ 9 FULL і ≈ 8 NONE. Потрібна частина «11e — хвости Grim» (або розширити 11b):

- **NONE → PARTIAL/NARR (≥ 8):**
  - наративні RT-рядки (honest-tongue, truth-bind, shame-ward-boon, slip-grip, threshold-line): дозволити `systemTest` + `note` у валідаторі або перевести в NARRATIVE;
  - телепорти через наявний `teleportSelf`: short-step (Teleport p245: WPB+SL ярдів — потрібна E-D `sl`), dark-door, burrow-pool;
  - cloak-of-nothing (Shroud of Invisibility) — наявний стан `invisible`;
  - shouldered-pain (Martyr) — ціль `grantSource`, як Warding Bond;
  - mercy-stroke (Swift Passing) — `kill`, якщо HP = 0;
  - vigour-of-the-dead — `grantAction` для Undead-союзників;
  - fickle-omen / ill-starred-mark (FP);
  - steadfast-ranks — талант.
- **PARTIAL → FULL (≥ 9):** AR за матеріалом броні (forked-arc, gilded-javelin, ore-wrench), основна ціль і шкода зони (furnace-burst), вибір локації (pinprick-doll), ланцюг (forked-arc), залишок TT (brow-blaze — War Leader, betrayal-whisper, overhead-bastion, static-cage, hate-the-wicked), FACE ×2, COND ×4, temper-bands, reaper-blade, feral-surge (SK_BAN), soothing-hush/cradle-relief/plague-mist, gloom-sight (схоже, дані: Dark Vision на IB раундів), scale-mirage, spellward-shout, stag-leap, even-handed-blade.

## 4. Overcast — канон для дизайну

**Arcane** (p236). Надлишок SL понад CN можна витратити на overcast, максимум IntB + WPB SL. Виміри: Range, AoE, Duration, Targets; Damage — лише для *magic missile*. «Spells may have additional options in their descriptions». Range «You» — лише кастер. Range «Touch» і Duration «Instant/Special» не розширюються. Без AoE площу не збільшити. Petty не оверкастяться. Незаучене заклинання (із гримуара) не оверкаститься.

Таблиця з `tables.json` (page 236). Вона збігається з `OVERCAST_COLUMNS`; markdown-таблиця в `sections/09-magic.md` і `pages/p236.md` **зсунута на рядок — не використовувати**:

| SL | Targets | Damage | Range | AoE | Duration |
|---|---|---|---|---|---|
| 1 | +1 | +1 | ×2 | – | – |
| 2 | | +2 | | | ×2 |
| 3 | | +3 | | ×2 | |
| 5 | +2 | +4 | ×3 | | |
| 8 | | +5 | | | ×3 |
| 13 | | +6 | | | |
| 18+ | +3 | +7 | ×4 | ×3 | |

Стан рушія: зроблено повністю (`overcast.ts`: колонки, `trimOvercast`, `allowedOvercast` — Damage лише для missile, `overcastExtension`; бюджет `min(IntB+WPB, SL−CN)` у `cast-test/outcome.ts:78`). Не зроблено: **опції конкретного заклинання** («+1 Fear за +3 SL», «+1 якість за +3 SL», «+1 Blinded за +2 SL», «+WPB ярдів довжини за +2 SL»). Це E-D (`sl` / `perSl` у значеннях) і `perSl` у `attribute`.

**Blessings** (p220): «For every +2 SL you score in a Pray Test when attempting a Blessing, you may choose one of the following benefits: Range +6 yards; Targets +1; Duration +6 Rounds. If the Blessing has a Duration of ‘Instant’, you may not extend the Duration. You may choose the same option more than once.» Приклад: +4 SL на Blessing of Healing = 3 цілі дотиком, або 2 цілі до 6 ярдів, або 1 ціль до 12 ярдів.

**Miracles** (p222): «For every 2 Success Levels you achieve in a Miracle Pray Test, you may add additional Range, Targets, or Duration equal to the initial value listed in the Miracle… Miracles with a Range and Target of ‘You’ … can never have the Range or Targets increased… Duration of ‘Instant’ … cannot extend.»

Стан рушія: `prayerSteps = ⌊SL/2⌋`, `BLESSING_OVERCAST = [rangeYards +6, targets +1, durationRounds +6]`, `prayerOvercast(kind, steps, pick)` — **лише для `blessing`, один вимір на всі кроки, тільки в `details`**. Канон дозволяє розподілити кроки між вимірами. Мінімум для E-E — один вимір (UI уже є), далі за бажанням — розподіл, як `WfrpOvercast` у arcane. Наявні miracle-рядки Grim (FULL/PARTIAL) також отримують правильний overcast, але вердикти змінюються лише в 14 рядках §1.3/§1.1.
