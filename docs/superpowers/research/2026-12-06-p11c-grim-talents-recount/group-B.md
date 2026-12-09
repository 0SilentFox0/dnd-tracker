# Ч11c — перерахунок талантів, група B (бій): 54 рядки

Дата: 2026-12-08, main `2861c3e88`. Код не змінювався. Канон: `~/Work/wfrp-extract/out/wfrp5/pages/pNNN.md` (розділ таланти — `sections/04-skills-and-talents.md`, стор. 109–128). Grim перейменовує таланти; відповідник знайдено за описом у `feats.json` і звірено з текстом канону.

## 0. Що перевірено в коді

**Валідатор талантів** (`scripts/templates/systems/wfrp/validate.ts:229-283`, `validateFeatAbilities`). Пропускає лише: `note`, `wfrpTalent` (з `TALENT_KINDS`), `wfrpPassion`/`wfrpPsychology` (`FEAT_TRAIT_KINDS`, :67), `wfrpTestMod`, `wfrpCastMod`, `wfrpSpellList`, `wfrpDowntimeMod`, `flag sense`, `modifyStat` на `FEAT_STATS` (:59). **Не пускає** `wfrpReroll`, `wfrpCreature`, `wfrpIgnoreConditionMods`, `wfrpWeaponQuality`, інші `flag`, хоча рушій їх читає. Тому частина «D» насправді потребує розширення списку (VAL-1, S).

**`wfrpTalent`** (`systems/wfrp/rules/trait-kinds.ts:47`). `TALENT_KINDS = ambidextrous | dualWielder | trickRider | strongLegs | warLeader`, читає `hasTalent()` (`traits/talents.ts`). Це вже усталений шаблон «талант = прапорець + гачок у рушії». **`warLeader` реалізовано повністю:** союзник, якого підняв Leadership-перенос Momentum (`server/battle/momentum-mutation.ts:158`), тестує Fear Leadership-ом лідера, поки лідер на ногах, не Broken і не Afraid (`traits/psych-test.ts:27-45`). Це War Leader p128 = Grim `field-commander` → **D**.

**`wfrpTestMod`** (`ability-effects.ts:271`, `percentile/test-bonus.ts`). Поля: `test` (`*`, ключ навички, `skill:spec`, характеристика або група `magick|resistMagic|corruption`), `sl`, `advantage`, `difficultyStep`, `target self|allAllies|allEnemies`, `rangeFt`. **Умови чи ситуації немає**: бонус діє на кожен тест цього ключа (на аркуші через `sheet-test/index.ts:146`, у бою через `wfrpTestBonus`, у downtime через `downtime/mods.ts`). Безумовні «Advantage на Heal/Swim» — це дані. Ситуативні («під час падіння», «щоб вирватися з пут») — ні, немає перемикача в діалозі кидка (`sheet-test/extra.ts`: лише `fortune|rerolls|critical`).

**Модифікатори атаки** (`combat/attack-mods/index.ts`). Реєстр `SOURCES = size, ranged, melee, helpless, traits, talents`, кожен мод має `key`:
- ranged (`attack-mods/ranged.ts`): `calledShot` -2, `range.<band>` (`RANGE_BAND_SL`: long -1, extreme -2; `range-band.ts:27`), `cover` -1 (з UI-прапорця або `lineOfFire`), `prone` -1, `weather`, `aim` +1, `moved` -1, `shootingIntoMelee`;
- melee (`attack-mods/melee.ts`): `calledShot` -2, `highGround`, `difficult` -1 (bad footing / клітинка difficult), `proneSelf`, `entangled`, `enclosed` (-1/-2 за reach).

`talentMods` зараз = лише `mountedMods`. **Джерела модів із здібностей немає.** Ситуативні вибори гравця вже є: `WfrpAttackMods {calledShot, cover, highGround, enclosed, badFooting, grapple}` (`percentile/fortune.ts:39`), UI — `systems/wfrp/ui/battle/AttackModsPicker.tsx`. Це готове місце для перемикачів OPT (Feint тощо).

**Вибір після кидка (replay).** `ctx.crit.negate({holder, actorId, cost})` → boolean. Це питання «так/ні» до будь-якого учасника після кидка: атака ставиться в `pendingChoice`, відповідь приходить через повторний прогін із тим самим seed (`lib/utils/battle/crit-choice/types.ts:52-57`, `fate-reaction-mutation.ts`). Так уже працюють Fate «How Did That Miss» (`resolve-attack/result.ts:153`) і Trap Blade (`resolve-attack/melee.ts:349`). Це готовий UI-вибір для «пожертвуй шкодою заради X» (Beat Blade, Disarm).

**Momentum** (`combat/momentum.ts`, canon5e `momentumModel: participant`). Є: `loseMomentum` (шкода, стан, провал), `spendMomentum`, `secondAttackBlocker`/`grantSecondAttack` (друга атака за Momentum, зброя в обох руках, `:85-127`), `wfrpState.meleeHit`, `momentumAttack`. Мутації: `momentum-mutation.ts` (друга атака; Leadership-перенос Momentum союзнику), `disengage-mutation.ts` (з Momentum — `freeDisengage`, без нього — тест; `Surrounded` блокує), `flee-mutation.ts` (кожен Engaged ворог отримує Momentum, утікач — Broken за кожного), `frenzy-mutation.ts`, `intimidate-mutation.ts`, `grapple-mutation.ts`.

**Інше в рушії:**
- Outnumbering: `combat/engagement.ts:19` (`outnumberWeight`).
- Charge: `wfrpState.moveMode === 'charge'` (`slots.ts:131`; `chargeSb` у `combat/mounted.ts:25`).
- Reach-бонус захисника: `combat/defence.ts:77` (`longer`).
- Розмір: `traits/size.ts`.
- `disarmed`-маркер: `combat/disarm.ts`.
- Reload: `attack.ammo.reload` (`combat/extract-attacks.ts:174`, ядро `lib/utils/battle/ammo/spend.ts`).
- Dangerous: `setup.ts:223`, `quality-effects.ts:114`.
- Partial/Weakpoints: `mitigate.ts:242-251`.
- Додаткові кроки шкоди: `computeWfrpDamage.extra` (`combat/damage.ts`), туди вже йде `frenzy`.
- Crit «кинь двічі, бери краще»: `wfrpReroll {on:'critInflicted', mode:'keepBetter'}` → `mitigate.ts:393`, `crit-table.ts:70`.
- Painless (ігнор штрафів Critical Wounds, крім ампутації): `combat/crit-effect.ts:80`.

**Стани** (`conditions/apply.ts`, `applyWfrpConditionTo`). Це **одна точка входу** для всіх станів: є `isImmune` (ядровий прапорець `conditionImmunity`, :118), обчислення `levels` (:157) і в кінці `loseMomentum(next)` (:245). Сюди лягають і CG (зменшити рівні), і Resolute (Cool-тест, щоб зберегти Momentum). Скидання стану — `reduceWfrpCondition`.

**Fear/Terror** (`traits/psychology.ts:73`, `pickThreat`). Загрози фільтруються за `isHostile`. В extended-моделі є прецедент імунітету за групою: `hatesTarget(tester, source)` знімає Fear (`:87`). Група матчиться через `inGroup(p, group)` (`traits/passions/table.ts:57`) по `abilities.race` / `abilities.creatureType`. Юніти Grim мають `statblock.creatureType` ∈ `Raiders 27 / Beasts 21 / Restless Dead 11 / Cultists 9 / Horrors 8 / Constructs 6`, і він доходить до учасника (`lib/utils/battle/participant/from-unit.ts:267`). Fear/Terror мають 26 юнітів, у кожній із 6 груп. Тобто 6 рядків Unafraid = рівно 6 тем юнітів.

**Frenzy.** `wfrpPassion frenzy` означає **автоматичний** WP-тест на початку кожного ходу (`traits/passions/tick.ts:203`). Ручна кнопка Frenzy у `PsychologyPanel` доступна **будь-якому** герою без таланту (`hooks/usePsychologyPanel.ts:59`). Тож талант Frenzy (тест за бажанням) поточними даними не виражається: `wfrpPassion` примушує, а без нього талант нічого не дає. До речі, `simmering-fury` (Battle Rage, «без тесту») теж записаний як `wfrpPassion frenzy`, тобто як примусовий тест. Це для групи, де цей рядок.

**Рельєф.** Карта має лише `TerrainCell.kind: wall|barrier|hazard|difficult` (+`difficult`, `label`; `types/battle-grid.ts:158,257`). **Типу місцевості (coastal/desert/…) немає** ні на клітинці, ні на карті. Ядровий прапорець `flag ignoreDifficultTerrain` (`lib/utils/battle/grid/edges.ts:129`, `path.ts:259`) знімає штраф з **усіх** difficult-клітинок (WFRP вже дає його Flier, `traits/recipes.ts:181`). Падіння, Pursuit і Silent Takedown у WFRP-рушії відсутні.

**Зцілення.** Daily recovery (Endurance, `downtime/heal.ts:19`, викликається з `plan-period/plan-hero.ts:51`) і Heal-endeavour (`downtime/endeavours.ts:267`). Бонус «+N Wounds» не виражається `wfrpDowntimeMod` (`ability-effects.ts:359`: лише `sl/unitsSl/coins/altSkills`).

**Похідні характеристики.** `modifyStat wfrpX` складається в характеристики в бою й на аркуші-тесті (`characteristics/char-stats.ts` `withCharMods`, `combat/participant.ts:209`, `sheet-test/index.ts:146`). Але **Wounds** (`progression.maxHp` у `systems/wfrp/index.ts:86`, `sheet-block.ts:151`) рахуються з `readCharacteristics` **без** талантів. +5 T не змінює TB у формулі Wounds. Ag ні в що похідне не входить (Move від Ag не залежить), тож для `quick-feet` ключ `CM_DERIVED` хибний.

**Класифікатор.** Рядок із порожніми `abilities` = `empty` → **NONE** незалежно від ручного вердикту (`scripts/content/lib/classify.ts:41,75`). DMG-рядки мають у `verdicts.json` PARTIAL, але фактично рахуються як NONE.

**Припущення для однорідності (рішення ліда).** Якщо в таланті є другорядне речення про підсистему, якої в застосунку взагалі немає (Pursuit, падіння, Silent Takedown, «Dodge у тісноті»), я не вважаю його блокером FULL, коли основна бойова механіка працює наскрізь. Такі рядки нижче позначені «†».

## 1. Рядки

«зараз» — фактичний стан за класифікатором (вердикт у `verdicts.json`, ключ, форма). У групі всі 52 empty-рядки рахуються як N.

### 1.1 OPT — бойові опції (20)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| battle-press | N `OPT` empty | Combat Master p116: рахуєшся за двох при outnumbering (p167) | `outnumberWeight` ×2 для носія | S TAL-1 | F |
| blade-bind | N `OPT` empty | Beat Blade p115: після влучання в melee можна відмовитися від шкоди → ціль до кінця твого наступного ходу не може парирувати Melee (лише Dodge), атаки по ній з Advantage; марно проти більшого Size | Вибір після кидка + маркер `beaten` (захист без Melee, атаки по цілі з Advantage) | M OPT-2 | F |
| blood-fury | N `OPT` empty | Frenzy p120: успішний WP-тест → Frenzy (p184: додаткові атаки, ігнор психології, +шкода) | Сам ефект Frenzy є. Потрібен гейт: кнопка ручного Frenzy лише в носія таланту (`wfrpTalent frenzy`). `wfrpPassion frenzy` не годиться, бо це примусовий тест щоходу | S TAL-1 | F |
| bolt-for-it | N `OPT` empty | Flee! p120: після Disengage — одразу додатковий Move; Flee без Broken; +1 SL утікачу в Pursuit | `flee-mutation`: не давати Broken; `disengage`: +Move до бюджету руху. Pursuit — † | S TAL-1 | F† |
| charge-stopper | N `OPT` empty | Reaction Strike p124: коли тебе Charge-ять — Challenging Initiative-тест → безкоштовна атака по нападнику поза чергою, 1 раз за раунд | Тригер «мене атакують з `moveMode charge`» + атака поза ходом основною зброєю | M OPT-3 | F |
| counterstrike | N `OPT` empty | Riposte p124: виграв Opposed-захист у melee → завдаєш шкоди, ніби ти атакував | Гілка «захисник виграв» у `resolve-attack/melee.ts` + шкода за зброєю захисника (аналог counter-crit) | M OPT-3 | F |
| diversion | N `OPT` empty | Distract p118: Move → Opposed Athletics/Perform/Sleight of Hand vs Perception, ціль ≤2 ярди; виграв → ціль втрачає Momentum і до кінця твого наступного ходу не може його здобути чи тестувати з Advantage | Нова дія-тест (шаблон `intimidate-mutation`) + маркер «без Momentum/Advantage» (`withMomentum` уже вміє відмовити, як для Afraid) | M OPT-4 | F |
| dogged-pursuit | N `OPT` empty | Relentless p124: ворог Disengage від тебе → після його ходу Challenging Athletics/Drive/Ride → додатковий Move навздогін і вільний Disengage від інших; +1 SL у Pursuit | Реакція на чужий Disengage (вікно після ходу) + рух поза ходом. Pursuit — † | M OPT-3 | F† |
| false-attack | N `OPT` empty | Feint p119: у melee, якщо Momentum у тебе і не в цілі, можеш змусити захищатися Intuition | Перемикач `feint` в `AttackModsPicker` (лише коли умова виконана) + захист цілі за Intuition у `meleeContextOf` | S TAL-1 | F |
| field-commander | N `OPT` empty | War Leader p128: союзники, на яких ти вплинув Leadership у бою, тестують Fear твоїм Leadership до кінця бою; не діє, якщо ти мертвий/Broken/Unconscious/Fear | **Нічого**: `wfrpTalent warLeader` реалізовано наскрізь (див. §0). Ключ `OPT` хибний | **D** | F |
| flurry-strike | N `OPT` empty | Furious Assault p120: раз за раунд, якщо влучив у melee, можеш втратити Momentum заради додаткової атаки | `secondAttackBlocker`: для носія не вимагати зброї в обох руках, вимагати `meleeHit`; раз за раунд (`momentumAttack` уже є) | S TAL-1 | F |
| formation-drill | N `OPT` empty | Drilled p119: союзники вільно роблять Disengage від ворога, з яким ти теж Engaged; на своєму ході можеш втратити Momentum і дати його суміжним союзникам із Drilled | Див. DR-1 | M DR-1 | F |
| giant-s-bane | N `OPT` empty | Slayer p126: коли тебе Charge-ить істота більшого Size — автоматично отримуєш Momentum | Гачок у melee-резолві: нападник `moveMode charge` і більший → `withMomentum(target, true)` | S TAL-1 | F |
| grim-resolve | N `OPT` empty | Resolute p124: коли отримуєш стан — Challenging Cool-тест, щоб зберегти Momentum | `applyWfrpConditionTo` перед `loseMomentum` (:245): авто-тест `selfTest` за Cool. Потрібен `rng` у вхідних даних стану | S TAL-1 | F |
| quibbler | N `OPT` empty | Argumentative p115: Charm vs Cool, щоб утягти в безглузду суперечку; втягнутий має -3 SL до непов'язаних тестів, доки щось важливіше не відволіче | Соціальна сцена поза боєм. Тест Charm/Cool застосунок кидає на аркуші й без таланту, а наслідок вирішує DM | NARR | NARR |
| quick-draw | N `OPT` empty | Fast Shot p119: якщо не Engaged — один постріл зарядженим Pistol до першого ходу раунду; це твоя Action, на своєму ході атакувати вже не можна | Дія поза чергою на початку раунду (до першого ходу) + блок атаки на своєму ході | M OPT-3 | F |
| short-blade-trick | N `OPT` empty | In-fighter p121: (1) супротивники не отримують бонусу захисту за довшу зброю (p300); (2) Action: Opposed Melee — переможець вирішує, чи йде «in-fighting» (зброя довша за Short = Improvised); на старті ходу супротивник може втратити Momentum, щоб вийти | (1) `defence.ts:77`: `longer = 0`, якщо нападник має талант → **P**. (2) дія + стан in-fighting — OPT-4 | S TAL-1 → M OPT-4 | P → F |
| turn-the-tables | N `OPT` empty | Reversal p124: в Opposed Melee, коли тебе вразили, але твій тест успішний, — зберігаєш Momentum | У melee-резолві для носія пропустити `loseMomentum` за цієї умови | S TAL-1 | F |
| vital-strike | N `OPT` empty | Strike to Injure p127: Critical Wound — кидай двічі, обирай; без штрафу Called Shot на Silent Takedown (p135) | `wfrpReroll {on:'critInflicted', mode:'keepBetter'}` рушій уже читає (`mitigate.ts:393`; так зроблено заклинання `cruel-cut-boon`). Валідатор талантів його не пускає. Silent Takedown — † | S VAL-1 | F† |
| weapon-wrest | N `OPT` empty | Disarm p118: як нападник у melee при +4 SL і більше можеш пожертвувати шкодою → ціль втрачає зброю (1d10 футів); можна втратити Momentum, щоб схопити її; марно проти більшого Size / неозброєного | Вибір після кидка (OPT-2) + маркер `disarmed` (є, `combat/disarm.ts`). Перехоплення зброї — DM/note | M OPT-2 | F |

### 1.2 ATKPEN — зняття штрафів атаки (8)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| crack-marksman | N `ATKPEN` empty | Sharpshooter p125: Ranged без штрафів за Prone і cover; «трюкові» постріли — DM | ATK-1 `{attack:'ranged', keys:['cover','prone'], floor:0}` | S ATK-1 | F |
| long-shot | N `ATKPEN` empty | Sniper p126: без штрафу на Long, лише -1 SL на Extreme | ATK-1 `{ranged, keys:['range.long'], floor:0}` + `{ranged, keys:['range.extreme'], floor:-1}` | S ATK-1 | F |
| measured-blow | N `ATKPEN` empty | Careful Strike p116: Called Shot у melee -1 SL; з Advantage — без штрафу | ATK-1 `{melee, keys:['calledShot'], floor:-1}` + `{…, floor:0, when:'advantage'}` | S ATK-1 | F |
| penance-bearer | N `ATKPEN` empty | Flagellant p119: не відчуваєш болю, ігноруєш штрафи Critical Wounds, крім ампутацій; якщо інша здібність дає Frenzy — входиш у нього без тесту, щойно отримав Wound | (1) рівно гілка Painless у `crit-effect.ts:80`. (2) Frenzy на Wound для власника Frenzy. Обидва — гачок `hasTalent(…,'flagellant')`. Ключ `ATKPEN` хибний (це штрафи крит-ран) | S TAL-1 | F |
| pinpoint-shot | N `ATKPEN` empty | Deadeye Shot p117: Called Shot у Ranged -1 SL; при прицілюванні (aim, p167) — без штрафу | ATK-1 `{ranged, keys:['calledShot'], floor:-1}` + `{…, floor:0, when:'aimed'}` (`wfrpState.aim` є) | S ATK-1 | F |
| powder-hand | N `ATKPEN` empty | Gunner p120: з Blackpowder/Engineering/Explosive ігноруєш Dangerous | ATK-2 `{flaw:'dangerous', groups:[…]}` → гейт у `setup.ts:223` | S ATK-2 | F |
| swift-reload | N `ATKPEN` empty | Rapid Reload p124: Reload-вада зброї −1 | ATK-2 `{flaw:'reload', by:-1}` → `extract-attacks.ts:174` | S ATK-2 | F |
| tight-quarters-fighter | N `ATKPEN` empty | Enclosed Fighter p119: ігноруєш штрафи Melee за тісноту; Dodge, навіть коли через тісноту не можна | ATK-1 `{melee, keys:['enclosed'], floor:0}`. Заборони Dodge через тісноту в рушії немає — † | S ATK-1 | F† |

### 1.3 TERRAIN — рельєф, плавання, падіння (9)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| terrain-strider-coastal | N `TERRAIN` empty | Striding Gait (Terrain) p127: ігноруєш усі штрафи руху в обраній місцевості (Coastal, Desert, Rocky, Tundra, Wetland, Woodland); +2 SL у Pursuit там | Тип місцевості на карті + фільтр `ignoreDifficultTerrain` за ним. Pursuit — † | M TER-1 | F† |
| terrain-strider-desert | так само | p127 | так само | M TER-1 | F† |
| terrain-strider-rocky | так само | p127 | так само | M TER-1 | F† |
| terrain-strider-tundra | так само | p127 | так само | M TER-1 | F† |
| terrain-strider-wetland | так само | p127 | так само | M TER-1 | F† |
| terrain-strider-woodland | так само | p127 | так само | M TER-1 | F† |
| born-swimmer | N `TERRAIN` empty | Strong Swimmer p127: Advantage на Swim-тести; +2 SL у плавальних Pursuit | `wfrpTestMod {test:'swim', advantage:'advantage'}`, безумовно. Опис Grim («плаває як ходить; DM знімає штрафи») пом'якшений, суть та сама. Pursuit — †. Ключ `TERRAIN` хибний (→ TM) | **D** | F† |
| feline-landing | N `TERRAIN` empty | Catfall p116: будь-яке падіння — навмисне (Athletics-тест зменшує шкоду); Advantage на Athletics під час падіння | Advantage ситуативний («під час падіння»): потрібен перемикач ситуації при кидку. Шкоди від падіння в рушії немає, її рахує DM — † | S SIT-1 (спільна з A/C) | F† |
| supple-frame | N `TERRAIN` empty | Contortionist p117: протискуєшся в щілини (на розсуд GM); Advantage на Athletics, щоб вирватися з пут | Ситуативний Advantage («втеча з пут») — SIT-1. Опційно: прив'язати до тесту виходу з Entangled. Решта — розсуд DM | S SIT-1 | F |

### 1.4 DMG — бонус шкоди (3)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| heavy-hitter | P у `verdicts.json`, фактично **N** (empty) `DMG` | Strike Mighty Blow p127: +1 шкоди melee-зброєю, +2, якщо атака з Advantage | DMG-1 `{attack:'melee', value:1}` + `{…, value:2, when:'advantage'}` (або `advantageValue`) | S DMG-1 | F |
| reckless-rush | P → фактично **N** (empty) `DMG` | Berserk Charge p115: при Charge +2 шкоди | DMG-1 `{attack:'melee', value:2, when:'charge'}` (`moveMode charge`) | S DMG-1 | F |
| telling-shot | P → фактично **N** (empty) `DMG` | Sure Shot p127: Ranged +1 шкоди, ігнор броні з Partial; з Impale — ігнор і Weakpoints | DMG-1 `{attack:'ranged', value:1, ignoreFlaws:['partial','weakpoints']}`. Weakpoints — лише з Impale, але без вимоги крита (зараз `ctx.crit && impale`) | S DMG-1 | F |

### 1.5 CG — менше рівнів стану (4)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| hard-head | N `CG` empty | Iron Jaw p121: перше отримання Stunned за зіткнення — на 1 рівень менше | CG-1 `{condition:'stunned', per:'encounter'}` | S CG-1 | F |
| slow-to-bleed | N `CG` empty | Implacable p121: щоразу, коли отримуєш Bleeding, — на 1 менше | CG-1 `{condition:'bleeding', per:'always'}` | S CG-1 | F |
| stout-heart | N `CG` empty | Stout-hearted p126: перше отримання Broken за зіткнення — на 1 менше | CG-1 `{condition:'broken', per:'encounter'}` | S CG-1 | F |
| stubborn-grit | N `CG` empty | Tenacious p127 (заголовок на p127; текст у витягу злився з Strong Swimmer): перше отримання Fatigued за зіткнення — на 1 менше | CG-1 `{condition:'fatigued', per:'encounter'}` | S CG-1 | F |

### 1.6 IMM — імунітет до страху за групою (6)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| unafraid-beasts | N `IMM` empty | Fearless (Enemy) p119: імунітет до страху від ворогів обраної групи; можна брати кілька разів | IMM-1 `wfrpFearless {group:'=Beasts'}` → фільтр у `pickThreat` | S IMM-1 | F |
| unafraid-constructs | N `IMM` empty | p119 | `{group:'=Constructs'}` | S IMM-1 | F |
| unafraid-cultists | N `IMM` empty | p119 | `{group:'=Cultists'}` | S IMM-1 | F |
| unafraid-horrors | N `IMM` empty | p119 | `{group:'=Horrors'}` | S IMM-1 | F |
| unafraid-raiders | N `IMM` empty | p119 | `{group:'=Raiders'}` | S IMM-1 | F |
| unafraid-restless-dead | N `IMM` empty | p119 | `{group:'=Restless Dead'}` | S IMM-1 | F |

### 1.7 HEALMOD (2)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| field-bandager | N `HEALMOD` empty | Field Dressing p119: Heal-тести з Advantage; легко робиш шини й бинти з підручного | `wfrpTestMod {test:'heal', advantage:'advantage'}`, безумовно: аркуш, бій, downtime-`tend`. Бинти — наратив. Ключ `HEALMOD` хибний (→ TM) | **D** | F |
| fast-mender | N `HEALMOD` empty | Robust p124: щоразу, коли тестуєш зцілення Wounds, лікуєш ще 2 | HEAL-1: `wfrpDowntimeMod.healWounds: 2` → `rollDailyRecovery` (при успіху) і Heal-endeavour, де пацієнт — носій | S HEAL-1 | F |

### 1.8 CM_DERIVED (2)

| slug | зараз | канон (стор.; механіка) | чого бракує | тип | після |
|---|---|---|---|---|---|
| quick-feet | P `CM_DERIVED` struct | Lightning Reflexes p121: +5 Ag (не рахується як Advances) | **Нічого**: `modifyStat wfrpAg` діє в бою й на аркуші-тесті, похідного від Ag немає. Ключ хибний → вердикт FULL. (maxRank 3 — рішення Grim, не канон) | **D** | F |
| hale-constitution | P `CM_DERIVED` struct | Very Resilient p128: +5 T (не Advances) | TB у бою вже враховано (`participantChars`). Wounds (`maxHp`, `sheet-block`) рахуються з T без талантів | S CMD-1 | F |

## 2. Можливості

| ID | що додати | де в коді | розмір | рядки | ризики |
|---|---|---|---|---|---|
| **VAL-1** | Пустити в таланти `wfrpReroll` (і нові види нижче) у `validateFeatAbilities` | `scripts/templates/systems/wfrp/validate.ts:256-283` | S (рядок + тест) | vital-strike | — |
| **TAL-1** | Нові `TALENT_KINDS`: `combatMaster`, `frenzy`, `flee`, `feint`, `furiousAssault`, `slayer`, `resolute`, `reversal`, `inFighter`, `flagellant` (+ `drilled`, `beatBlade`, `disarm` для DR-1/OPT-2). Кожен — один гачок у рушії: `outnumberWeight`×2 (`traits/size.ts`); гейт `canFrenzy` + той самий гейт у `frenzyMutation`; `flee-mutation` без Broken + `disengage` +Move; Feint-перемикач у `WfrpAttackMods`/`AttackModsPicker` + захист за Intuition (`meleeContextOf`); `secondAttackBlocker` без вимоги двох рук, з `meleeHit`; Slayer у melee-резолві; Resolute в `applyWfrpConditionTo`; Reversal у `settle`/melee; `longer=0` у `defence.ts`; Flagellant у `crit-effect.ts:82` + Frenzy на Wound. i18n-опції `effects.wfrpTalent.options.talent.*` | `trait-kinds.ts:47`, перелічені файли | S кожен, ~M разом | battle-press, blood-fury, bolt-for-it, false-attack, flurry-strike, giant-s-bane, grim-resolve, turn-the-tables, penance-bearer; short-blade-trick → P | Гейт `canFrenzy` змінює поведінку для героїв без таланту: зараз кнопка є в усіх. Це канон, але зміна UX, треба згода власника. Для Resolute потрібен `rng` у `SystemConditionApply`: перевірити всі виклики |
| **ATK-1** | Ефект `wfrpAttackModFloor {attack:'melee'\|'ranged', keys:string[], floor:int≤0 (типово 0), when?:'advantage'\|'aimed'}`: нове джерело в `collectAttackMods`, що піднімає мінусові моди з цими `key` до `floor`. `when:'advantage'` — після підсумку режимів; `aimed` — `wfrpState.aim` на ціль | `combat/attack-mods/index.ts`, `talents.ts`, `ability-effects.ts`, row у `ability-effect-rows*.ts`, `WFRP_EFFECT_KINDS`, VAL-1 | S | crack-marksman, long-shot, measured-blow, pinpoint-shot, tight-quarters-fighter | Ключі модів стають публічним контрактом (`range.long`, `calledShot`, `cover`, `prone`, `enclosed`): перелічити в enum, не вільний рядок |
| **ATK-2** | `wfrpWeaponFlaw {flaw:'dangerous'\|'reload', ignore?:true, by?:-1, groups?:[…]}` | `setup.ts:223` (dangerous), `extract-attacks.ts:174` (reload; потрібні ефекти власника) | S | powder-hand, swift-reload | Reload рахується при вилученні атак. Перевірити, чи `extract-attacks` бачить таланти героя (інакше — у `ammo/spend` через системний гачок) |
| **DMG-1** | `wfrpDamageBonus {attack:'melee'\|'ranged', value:1..4, when?:'advantage'\|'charge', ignoreFlaws?:('partial'\|'weakpoints')[]}`: крок `extra` у `baseDamage`, ignore — в `ignoredAp` | `combat/mitigate.ts:206-318` | S (S–M, якщо режим Advantage треба прокинути в `MitigateCtx`) | heavy-hitter, reckless-rush, telling-shot | «Атака з Advantage»: взяти підсумковий режим тесту атаки (у canon5e `advantageModel: reverse`) |
| **CG-1** | `wfrpConditionGuard {condition: stunned\|bleeding\|broken\|fatigued, reduce:1, per:'encounter'\|'always'}`. В `applyWfrpConditionTo` до обчислення `levels`: `levels -= reduce`; якщо 0 — нічого не ставити (і **не** знімати Momentum). Для `encounter` — `wfrpState.guardUsed[cond]` (стан бою скидається з новим боєм) | `conditions/apply.ts:157` | S | hard-head, slow-to-bleed, stout-heart, stubborn-grit | Fatigued від виходу з Frenzy та Broken від Fear/Flee йдуть через ту саму точку — це добре, але перевірити обхідні `upsertLabeled` |
| **IMM-1** | `wfrpFearless {group}` (група як у `wfrpPassion`: `=Beasts`). У `pickThreat` (`traits/psychology.ts:84`) відкинути загрози, де `inGroup(t.source, group)` | `traits/psychology.ts`, `ability-effects.ts`, row, VAL-1 | S | 6 × unafraid-* | **Terror:** канон каже «immune to fear» (p119), а Terror — окрема механіка (p184). Пропоную знімати лише `fear`, а Terror від цієї групи залишати; це рішення власника |
| **HEAL-1** | `wfrpDowntimeMod.healWounds: 1..4` (endeavour `any`) → +N у `rollDailyRecovery` при успіху та в Heal-endeavour для пацієнта-носія | `ability-effects.ts:359`, `downtime/heal.ts`, `plan-period/plan-hero.ts:51`, `downtime/endeavours.ts:267` | S | fast-mender | Зцілення в бою (Heal-дії) WFRP-рушій не має, тож † не потрібна |
| **CMD-1** | `woundsMax` / `maxHp` рахувати з характеристик **із** `modifyStat` талантів (як `withCharMods`, але з пасивних здібностей персонажа без бою) | `systems/wfrp/index.ts:86`, `characteristics/sheet-block.ts:88-151` | S–M (хуку `maxHp` треба дати здібності персонажа) | hale-constitution | Ловить і інші +T таланти/артефакти. Перевірити ратчет-тести HP |
| **DR-1** | `wfrpTalent drilled`: (а) `disengage-mutation`: якщо кожного ворога актора покриває союзник із `drilled`, Engaged з ним, — вільний Disengage без тесту, Action і Momentum; (б) `momentum-mutation` режим `drilled {allyIds}`: на своєму ході втратити Momentum → суміжні союзники з `drilled` отримують Momentum без тесту; (в) заклинання `steadfast-ranks`: замінити `note` на `wfrpTalent drilled` у `grantAbility` і додати `WfrpTalentSchema` до `MISC_GRANT_SCHEMAS` (`spells-grants.ts:171`) | `server/battle/{disengage,momentum}-mutation.ts`, UI кнопка в панелі Momentum | M (а і б по S) | formation-drill + spell steadfast-ranks (11b DR-1) | Канон каже «Disengage від ворога, з яким ти теж Engaged», а в застосунку Disengage від усіх одразу. Правило «всі вороги покриті» — консервативне наближення |
| **OPT-2** | «Пожертвуй шкодою»: після влучання в melee питання нападнику через наявний `ctx.crit.negate({holder: attacker, cost:'battleWfrp.ui.trade.<talent>'})`. «Так» → шкоди 0 і наслідок: `beatBlade` → маркер `beaten` до кінця наступного ходу нападника (захист лише Dodge, атаки по цілі з Advantage); `disarm` (лише при +4 SL і більше) → `disarmed`. Обидва — лише проти цілі не більшого Size | `resolve-attack/melee.ts`, `conditions` / `tables/schema.ts MARKER_KEYS`, `defence.ts` | M | blade-bind, weapon-wrest (далі те саме для Shieldsman-push, якщо він є в іншій групі) | Питання з'являється на кожне влучання носія, тож це шум. Показувати лише за `margin ≥ 4` для Disarm і, можливо, за перемикачем «пропонувати обмін» в `AttackModsPicker` |
| **OPT-3** | Реакції й дії поза ходом. Riposte: у melee-резолві гілка «захисник виграв» → шкода нападнику за найкращою парирувальною зброєю (як counter-crit). Reaction Strike: на атаці з `moveMode charge` — авто-тест Initiative цілі → вкладена атака до атаки нападника. Fast Shot: дія на початку раунду до першого ходу (не Engaged, Pistol заряджений) + блок атаки на своєму ході. Relentless: після ходу ворога, що зробив Disengage від носія, — вікно-тест Athletics → додатковий Move зараз | `resolve-attack/melee.ts`, `turn/round-order.ts`, новий `fast-shot-mutation`, ядрове вікно реакцій (`lib/server/battles/mutations/counter-window/reaction-window.ts`) | M кожен, L разом | counterstrike, charge-stopper, quick-draw, dogged-pursuit | Найдорожче. Атака поза ходом ламає припущення `requireOwnTurnActor`. Riposte найдешевший (усе в одному резолві), Relentless і Fast Shot — найризикованіші |
| **OPT-4** | Opposed-дія таланту (шаблон `intimidate-mutation`): `{skill(s), vs, range, onWin: marker}`. Distract → маркер «без Momentum/Advantage до кінця твого наступного ходу» (гачок у `withMomentum` і в режимах тесту). In-fighter → стан `inFighting` на парі (зброя довша за Short = Improvised; вихід за Momentum на старті ходу) | `server/battle/`, `conditions`, UI-кнопка | M | diversion, short-blade-trick (P→F) | Distract використовує **Move**, а не Action. Перевірити бюджет руху (`movementUsed`) |
| **TER-1** | `BattleMapConfig.biome?: 'coastal'\|'desert'\|'rocky'\|'tundra'\|'wetland'\|'woodland'` (вибір у редакторі карти; опційно per-cell `TerrainCell.biome`) + ядровий `flag ignoreDifficultTerrain {terrain?: biome}`: `ignoresDifficultTerrain(mover, map)` фільтрує за біомом | `types/battle-grid.ts:86,257`, `lib/utils/battle/grid/{edges,path}.ts`, схема прапорця в `lib/utils/abilities/schema/effects.ts:354`, редактор карти, VAL-1 (`flag ignoreDifficultTerrain`) | M (ядро + UI редактора) | 6 × terrain-strider-* | Зміна ядрового типу карти: D&D-прапорець без `terrain` працює як зараз. Biome на рівні карти — наближення для мішаних карт |
| **SIT-1** | Ситуативний `wfrpTestMod.when: '<situation key>'` + перемикач у діалозі кидка на аркуші (`sheet-test/extra.ts` → `situations: string[]`). Очікую, що її спроєктують групи A/C (умовні бонуси до тестів навичок); тут — лише споживач | — | S–M | feline-landing (`athletics`, `falling`), supple-frame (`athletics`, `escapeBonds`) | Вирівняти ID з A/C |

## 3. Підсумок групи

| | F | P | N | NARR |
|---|---|---|---|---|
| зараз (фактично за класифікатором) | 0 | 2 | 52 | 0 |
| (а) лише D (+вердикти) | 4 | 1 | 48 | 1 |
| (б) D + S (VAL-1, TAL-1, ATK-1/2, DMG-1, CG-1, IMM-1, HEAL-1, CMD-1) | 36 | 1 | 16 | 1 |
| (б′) те саме + SIT-1 з груп A/C | 38 | 1 | 14 | 1 |
| (в) усе (+DR-1, OPT-2/3/4, TER-1) | 53 | 0 | 0 | 1 |

- (а) D: field-commander (`wfrpTalent warLeader`), born-swimmer (`wfrpTestMod swim advantage`), field-bandager (`wfrpTestMod heal advantage`), quick-feet (вердикт FULL, прибрати `CM_DERIVED`); quibbler → NARRATIVE. hale-constitution лишається P.
- Хибні ключі у `verdicts.json`:
  - field-commander `OPT` → D;
  - vital-strike `OPT` → CRIT reroll;
  - penance-bearer `ATKPEN` → крит-штрафи;
  - born-swimmer/feline-landing/supple-frame `TERRAIN` → TM/SIT;
  - field-bandager `HEALMOD` → TM;
  - quick-feet `CM_DERIVED` → немає;
  - heavy-hitter/reckless-rush/telling-shot: вердикт PARTIAL при порожніх `abilities` (фактично NONE).
- **11c-1:** усі D + S-пакет: VAL-1, TAL-1 (без `drilled/beatBlade/disarm`), ATK-1, ATK-2, DMG-1, CG-1, IMM-1, HEAL-1, CMD-1 (+SIT-1, якщо її беруть групи A/C) → +36 (+2) FULL. Порядок: VAL-1 → ATK-1/CG-1/IMM-1/DMG-1 (найбільше рядків на одиницю роботи) → TAL-1.
- **11c-2:** DR-1 (разом із заклинанням `steadfast-ranks` з 11b), OPT-2, TER-1, OPT-4 (Distract + In-fighter), OPT-3 (Riposte → Reaction Strike → Fast Shot → Relentless; останні два — кандидати на відкладення, якщо бюджет стиснеться: тоді 2 рядки лишаються N).
- Відкриті рішення власника: гейт ручного Frenzy лише за талантом (TAL-1); Fearless проти Terror (IMM-1); правило † (другорядні речення про відсутні підсистеми не блокують FULL).
