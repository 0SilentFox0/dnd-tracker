# Ч11d — перерахунок групи A (ілюзії, інформація/зв'язок, контроль розуму, примусова поведінка, чари, NARR): 54 рядки

Дата: 2026-12-09, main `6bbfd94f0`. Код не змінювався, тести не запускались. Канон — `description` у `data/templates/srd-5.2/spells.json`.

## 0. Що перевірено в коді (опорні механізми)

- **Джерела даних рядків.** `scripts/srd/overrides/spells-utility.ts` (хелпери `utility()` → `executionMode: utility`; `narrative(id, text, dur)` → `mark + note` ⇒ класифікатор автоматично дає NONE, `scripts/content/lib/classify.ts:53`); `scripts/srd/overrides/spells.ts` і `spells-riders.ts` (ключі `srd-2024_<slug>`); решта — автоконверсія `scripts/srd/convert/spells.ts`. Вердикти — `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (генерує `scripts/srd/build-coverage-verdicts.ts`).
- **Прецеденти вердиктів:** `charm-person`, `animal-friendship`, `hypnotic-pattern` = FULL лише з `charmed` (+`breakOnDamage`); `command` = FULL з `forcedAction` (опція `drop` не моделює предмети — лише пропуск ходу); `tongues`, `comprehend-languages`, `detect-thoughts`, `scrying`, `commune`, `augury` = utility FULL (`sheetEffect`/`askDm`); `water-walk` = utility FULL без моделі ходьби по воді на мапі.
- **`forcedAction`** (`lib/utils/abilities/registry/effects/forced.ts`, схема `schema/kinds.ts:18`): `approach|flee|drop|prone|halt|wander|attackRandom|normal`, лише на `turnStart`; `flee` = витрачає дію (≈ Dash, додає `extraMovement`), напрям руху перевіряє `directionalMoveBlock` (`lib/utils/battle/grid/path.ts:403-425`) відносно `sourceId` (= кастер гранту). Стан має поле `direction`, але його ставить лише `wander` (випадково).
- **`charm` (перехід на бік кастера)** — `lib/utils/abilities/registry/effects/control.ts:93` (`charmOrigin`, повернення — `engine/effects/charm.ts:restoreCharm`); у spellEffects дозволений (прецеденти `heroes-homm/puppet-master`, `grim-d100/gentle-beast`). Імунітет перевіряє лише ключ `'charm'` (`immuneTo(ps,id,'charm')`, `effects/each.ts:57`), **не** `charmed`.
- **`charmed`** забороняє атакувати джерело (`lib/utils/battle/attack/assert-allowed.ts:29`, `spell/targeting/resolve.ts:274`).
- **Прив'язка до стану:** `dot.linkedToCondition` (`registry/effects/hp.ts:345`, `effects/linked-condition.ts`) — dot живе, поки живе стан того ж касту. Для `grantAbility`/`flag` такого немає.
- **`grantAbility`** (`lib/utils/spells/model/schema.ts:348`) має `saveEnds`, `markers`, `onSuccess` (лише для `target: self`, `spell/cast/grant-ability.ts:64`). Ефектів «на успішний сейв» для цілей немає.
- **`chooseOne`** (`schema.ts:591`) — опції: NonRandom-ефекти, `grantAbility`, `summonInline`, `transform`, `naturalWeapon`, `weaponOverride`, `setWeather`; `suppressConditions` у опції не можна.
- **Повторне наведення після успішного сейву:** `resolution.immunityAfterSave` (`schema.ts:240`, `spell/cast/outcome-save.ts:254`, ключ `spell/save-immunity.ts`).
- **Повторний каст під концентрацією:** `grantCast` (`schema.ts:318`; прецеденти `call-lightning`, `flaming-sphere` з `moveSummonFeet`). Inline-ефекти — лише NonRandom (без `chooseOne`).
- **Зони** (`spell/model/zone-schema-factory.ts`): `terrain: difficult|obscured|blocksSight`, `move {feet, by: action|bonusAction|drift}` (прецедент `moonbeam`), `hidden` + `onEnter` (прецедент `alarm`), `label`. Зір читає `blocksSight` (`battle/vision/shadowcast.ts`, `battle/tiles/derive.ts`) — **однаково для всіх глядачів**. `anchoredZone` (`zone-schema.ts:47`): радіус ≤ 60, `who` — лише теги, не тип істоти.
- **Сенсори/вигляд:** `remoteSensor {move}` (`spell/model/map-effects.ts:24`, прецедент `arcane-eye`); `summonInline` з `hp: null` → об'єкт (`battle/summon/inline-summon.ts:150`); `phantom` — клон цілі з 1 HP на боці кастера (`battle/summon/phantom-summon.ts`) — **бойовий** клон з атаками, для ілюзій не годиться.
- **`flag revealed`** — глобальний для всіх (`battle/vision/sight.ts:137 isRevealed`), не «лише для кастера».
- **`spellImmunity {spellIds}`** — прецедент `shield` ↔ `magic-missile`; слаги ремапляться (`scripts/templates/lib/json-refs.ts:5`), перевірка — `battle/spell/spell-immunity.ts`.
- **Перевірки d20:** `checkBonus` з `skill` (`systems/d20/rules/checks/roll-check.ts:86`) читає й `passivePerception` (`:206`), який використовує Hide (`actions/run/handlers.ts:218`). `rollModifier.floor` дозволено **лише для `damage`** (`systems/d20/rules/ability-effects.ts:56`).
- **Сейв:** `resolution.save` без фіксованого DC; `saveModeIf` з умовами (`actorIsEnemy`, `targetCreatureType`…); `applyCondition.endsOn: ['allyHelp']` (`schema/kinds.ts:46`).
- **Дія Study** (Investigation проти DC заклинання) у рушії **відсутня**; дії d20 — `systems/d20/rules/actions/run/handlers.ts` (dash/help/hide/ready…).

## 1. Рядки

Легенда: **D** — лише дані/вердикт; **A-…** — можливість із §2; † — правило «другорядне речення про відсутню підсистему».

### 1.1 Ілюзії й маскування

| slug | зараз | канон (бойово значуще) | рушій зараз | бракує | пропозиція | після | розм. |
|---|---|---|---|---|---|---|---|
| alter-self | P · ILLUSION_DISGUISE | 3 опції: Aquatic, Change Appearance (статистики не змінює), Natural Weapons; Magic action — змінити опцію | `chooseOne` aquatic + 4 naturalWeapon; Change Appearance — окремий `note` поза вибором | опції «вигляд» у виборі | **D**: перенести `note` «Change Appearance» в `chooseOne` (spells-utility.ts); зміна опції — † (перекаст) | FULL | — |
| arcanists-magic-aura | NONE · ILLUSION_DISGUISE | Mask: «заклинання й магічні ефекти вважають ціль істотою обраного типу» (ламає `hold-person`, фільтри типу); False Aura — для об'єкта (позабойове) | `note` | підміна типу для фільтрів | **D**: `chooseOne` [Mask → `flag` A-MASK, False Aura → `note`] (до A-MASK — utility+note ⇒ P); **A-MASK** | P → FULL | S |
| disguise-self | NONE · ILLUSION_DISGUISE | лише вигляд; Study + Investigation проти DC | `mark`+`note` ⇒ авто-NONE | — (бойового наслідку немає) | **D**: `utility(SELF,[sheet(1,'hour')])` (прецедент `water-walk`) | FULL | — |
| seeming | NONE · ILLUSION_INFO | те саме для кількох істот; невільна — Cha save | `narrative` (ally area) | — | **D**: utility, `sheet(8,'hour')`; targeting `area side all` (баг: зараз лише союзники) | FULL | — |
| hallucinatory-terrain | NONE · ILLUSION_DISGUISE | природний рельєф 150 фт виглядає інакше; на дотик незмінний; Study — розвіяти | `mark`+`note` | — (наслідок — лише рішення гравців; каст 1 хв) | **D**: utility, `sheet(1,'day')` + `askDm` | FULL | — |
| mirage-arcane | NONE · ILLUSION_INFO, OBJECT_TERRAIN_MANIP | 1 миля², відчутна ілюзія: може зробити Difficult Terrain; Truesight бачить | `mark`+`note` | — площа ≥ бойова мапа ⇒ ілюзія = рельєф мапи (DM малює редактором), каст 1 хв | **D**: utility, `sheet(10,'day')` + `askDm` (прецедент `water-walk`); див. питання Q2 | FULL | — |
| illusory-script | NONE · ILLUSION_DISGUISE | лише текст | `mark`+`note` | механіки для трекера немає | **D**: NARRATIVE | NARR | — |
| minor-illusion | NONE · ILLUSION_INFO | звук або образ ≤ 5 фт; Study → Investigation; фізичний контакт викриває | `mark`+`note` | образ, що блокує зір, і розвіювання | **D**: template cube 5, `zone {terrain:[blocksSight], label, rounds:10}` ⇒ P; **ILL-1** | P → FULL | M |
| silent-image | NONE · ILLUSION_INFO | образ ≤ 15 фт, Magic action — перемістити; Study | `mark`+`note` | розвіювання | **D**: template cube 15 range 60, `zone {terrain:[blocksSight], move:{feet:60,by:'action'}, rounds:100}` ⇒ P; **ILL-1** | P → FULL | M |
| major-image | NONE · ILLUSION_INFO | ≤ 20 фт, звук/запах, рух дією; апкаст 4+ без концентрації | `mark`+`note` | розвіювання; апкаст концентрації (група C) | **D**: як silent-image (cube 20, range 120, move 120) ⇒ P; **ILL-1** | P → FULL | M |
| programmed-illusion | NONE · ILLUSION_INFO, TRAP_TRIGGER | прихована до тригера, вистава ≤ 5 хв, перезаряд 10 хв†; Study | `mark`+`note` | прояв зони за тригером + розвіювання | **D**: `zone {hidden, onEnter:{note}}` (прецедент `alarm`) ⇒ P; **ILL-1** (+`revealOnTrigger`) | P → FULL | M |
| project-image | NONE · ILLUSION_INFO | копія кастера, нематеріальна, зникає від будь-якої шкоди; бачить її очима; Magic action — рух 60 фт | `mark`+`note`; **баг**: note «within 500 feet… can cast spells from its position» — канон 500 **миль** і без кастів | — | **D**: `summonInline {name:'Projected Image', hp:1, attacks:[]}` + `grantCast {cost:'action', cast:{…, moveSummonFeet:60}}` (прецедент `flaming-sphere`); зір — спільний для боку; Study — DM (решта — †) | FULL | — |
| mislead | P · ILLUSION_INFO | Invisible (кінчається від атаки/шкоди/касту) + ілюзорний двійник, Magic action — рух 2× Speed, бачить його очима | invisible + 3 ends-on-грантів + `mark` + `note` | двійник | **D**: прибрати `mark`/`note`; `summonInline {name:'Illusory Double', hp:null, attacks:[]}` + `grantCast {cost:'action', moveSummonFeet:60}`. Перевірити, що `hp:null`-об'єкт не блокує клітинку | FULL | — |
| phantasmal-force | P · ILLUSION_INFO | **одна** істота, Int save; фантазм ≤ 10 фт лише для неї; **на кожному твоєму ході** 2d8 psychic, якщо ціль у/біля фантазму; Study → кінець | template cube 10 + `dealDamage` 2d8 **на касті** (баг: шкоди при касті немає; ціль — одна) | періодичний урон від ходу кастера + Study-кінець | **D**: targeting enemy 60, прибрати миттєвий урон ⇒ P; **ILL-1** (Study знімає ефект з цілі) + **A-TICK** (dot на старті ходу кастера) | P → FULL | M |

### 1.2 Інформація, зв'язок, анти-віщування

| slug | зараз | канон | рушій зараз | бракує | пропозиція | після | розм. |
|---|---|---|---|---|---|---|---|
| nondetection | NONE · ILLUSION_INFO | ціль не можна наводити Divination-заклинаннями / сенсорами | `mark`+`note` | — | **D**: `flag spellImmunity {spellIds: [mind-spike, detect-thoughts, locate-creature, scrying, …divination з цілями]}` 4800 р. (прецедент `shield`) | FULL | — |
| mind-blank | P · ILLUSION_INFO | Immunity Psychic + Charmed; не читають думок/не знаходять/не контролюють розум | `conditionImmunity [charmed]` + `resistance psychic 100` | імунітет до `charm` (перехід боку) і divination | **D**: `conditions: ['charmed','charm']` + `spellImmunity` (той самий список, що й nondetection) | FULL | — |
| sequester | P · EXTRADIM_SPACE, ILLUSION_INFO | Invisible + не наводиться Divination; істота Unconscious, не старіє†; власна умова кінця†; кінець від шкоди | invisible + unconscious(breakOnDamage) + `mark`+`note` | divination | **D**: + `spellImmunity` (список), прибрати `mark`/`note` | FULL | — |
| mind-spike | P · ILLUSION_INFO | 3d8 psychic (½); при провалі ти завжди знаєш, де ціль; вона не може сховатися **від тебе**, Invisible не діє **проти тебе** | лише урон | «відкритий лише для джерела» | **A-REVEAL**: `flag revealed {to:'grantSource'}`. Чистий `revealed` (D) — надмірний (світить усім) ⇒ лишається P | P → FULL | S |
| sending | NONE · ILLUSION_INFO | повідомлення 25 слів, відповідь | `note` | механіки немає | **D**: NARRATIVE (бриф: «чисто рольова комунікація») | NARR | — |
| telepathic-bond | NONE · ILLUSION_INFO | телепатичний зв'язок 8 союзників | `mark`+`note` | механіки немає | **D**: NARRATIVE | NARR | — |
| contact-other-plane | P · CONTACT_BACKLASH | **DC 15** Int save кастера; провал — 6d6 psychic + Incapacitated до Long Rest; успіх — 5 питань | utility + `askDm` | сейв із фіксованим DC на себе | **A-FIXDC**: `resolution.save.dc: 15`, targeting self, effects `dealDamage 6d6` + `applyCondition incapacitated` + грант `trigger: rest → endEffect` (D-частина) + `askDm`; executionMode — звичайний | P → FULL | S |
| dream | NONE · NARRATIVE_UTILITY | посланець у трансі (Incapacitated, Speed 0)†; жахливий варіант: Wis save, провал — **без користі від відпочинку** + 3d6 psychic при пробудженні | enemy range 5 + save + `dealDamage` 3d6 (вердикт NONE вручну) | блок відпочинку | **D**: targeting enemy range «unlimited» (макс.), сейв+урон лишити (час «при пробудженні» †), note ⇒ P; **A-NOREST** | P → FULL | S |

### 1.3 Чари, контроль, примус

| slug | зараз | канон | рушій зараз | бракує | пропозиція | після | розм. |
|---|---|---|---|---|---|---|---|
| dominate-beast / -person / -monster (3) | P · CHARM_NO_MECHANICS | Charmed; Advantage на сейв, якщо б'єтеся; повтор сейву від шкоди; команди без дії — ціль виконує; Reaction цілі коштує твою Reaction | `charmed` + `saveEnds wisdom` + `repeatSaveOnDamage` | керування; **баг**: `saveEnds` (авто-сейв щоходу) — канон повторює лише від шкоди | **D**: прибрати `saveEnds`; + `charm {affectsHeroes:true, duration}` (перехід на бік кастера = «команди без дії»); `saveModeIf [{if:actorIsEnemy, mode:advantage}]` (перевірити семантику в контексті сейву); **A-CHARM-IMM** (без нього `charm` пробиває імунітет до `charmed`). Reaction-ціна — у питання Q3 | P → FULL | XS |
| planar-binding | NONE · MIND_CONTROL_COMMAND | Celestial/Elemental/Fey/Fiend, Cha save, служить 24 год+ (апкаст днями†); Hostile перекручує накази (DM) | `mark`+`note` | — | **D**: targeting enemy 60 `filter.creatureTypes:[celestial,elemental,fey,fiend]`, save cha, `charm {duration:14400}`; продовження чужого призову † | FULL | — |
| suggestion | P · MIND_CONTROL_COMMAND | Charmed до кінця або **доки ти/союзники не завдасте шкоди**; виконує дію ≤ 25 слів | `charmed` 4800 р.; **баг**: нема `breakOnDamage` | поведінка | **D**: `breakOnDamage + breakOnDamageFrom:'sourceSide'`; `chooseOne` пресетів (`grantAbility turnStart forcedAction` halt / flee / approach / `no_damage_dealt` «припини бій» / `askDm` «інше») ⇒ P; **A-LINK** (грант живе, поки живе `charmed`) | P → FULL | S |
| mass-suggestion | P · MIND_CONTROL_COMMAND, CHARM_NO_MECHANICS | те саме, до 12 цілей, 24 год | `charmed` 14400; той самий баг | — | як suggestion | P → FULL | S |
| modify-memory | P · MIND_CONTROL_COMMAND, OOC_UTILITY | Adv на сейв, якщо б'єтеся; Charmed **+ Incapacitated**; кінець від шкоди **або наведення іншого заклинання**; пам'ять — † | лише `charmed` | incapacitated, умови кінця, adv | **D**: + `applyCondition incapacitated`; `breakOnDamage` на обох; грант `trigger: spellCast role:'target' → endEffect match:'grant'` (як у `invisibility`); `saveModeIf actorIsEnemy→advantage` | FULL | — |
| geas | P · FORCED_BEHAVIOR | Charmed 30 днів; 5d10 psychic, якщо діє всупереч наказу (≤ 1/день) | `charmed` 14400 | урон за порушення (рішення DM) | **A-MANUAL**: грант на цілі з тригером «DM запускає» (`dealDamage 5d10`, ліміт 1/день) | P → FULL | M |
| antipathysympathy | NONE · FORCED_BEHAVIOR, AURA_ON_TARGET_BY_CREATURE_TYPE | ціль (істота/об'єкт) — **якір**; істоти обраного типу в 120 фт: Wis save → Frightened+геть від якоря / Charmed+до якоря (в 5 фт не відходить); кінець — сейв наприкінці ходу > 120 фт; імунітет 1 хв | **баг**: frightened накладається на саму ціль (enemy 60) | аура на якорі з фільтром типу, рух відносно якоря | **D**: `anchoredZone {radiusFeet:60, onEnter:{save:wis, effects:[frightened]}}` ⇒ P; **A-AURA** (група B: радіус 120, `who.creatureTypes`, `forcedAction` з `sourceId`=носій якоря, сейв-кінець поза аурою, `immunityAfterSave`) | P → FULL | M |
| compulsion | P · FORCED_BEHAVIOR, CHARM_NO_MECHANICS | Charmed; Bonus Action — задати горизонтальний напрям; кожна ціль на своєму ході витрачає весь рух у той бік, потім повторює сейв | `charmed` + `saveEnds` | рух у заданому напрямку | **A-DIR**: `forcedAction 'moveDirection'` з `direction` від `grantCast {cost:'bonusAction'}` + правило у `path.ts`; `saveEnds` уже ≈ «сейв після руху» | P → FULL | M |
| dissonant-whispers | P · FORCED_BEHAVIOR | 3d6 psychic (½); при провалі — негайно **Reaction**: відійти на повну швидкість (провокує OA) | лише урон | реакційний відхід | **A-REACTMOVE**: `push {mode:'away', feet:'speed', useReaction:true, provokes:true}`; `push` з фіксованими фт (D) — неточний, лишається P | P → FULL | M |
| fear | P · FORCED_BEHAVIOR, FEAR_INCOMPLETE | кидає тримане (прецедент `command drop` — без моделі предметів); Frightened; **кожен хід Dash геть** від тебе; сейв **лише** коли кінчає хід поза лінією зору | `frightened` 10 р., без повтору | примусова втеча; сейв поза LOS | **D**: + `grantAbility {target:'targets', ability:{trigger:turnStart, effects:[forcedAction flee]}}` ⇒ P; **A-LINK** (грант кінчається з frightened) + **A-SIGHT** (`saveEnds.when:'noSightOfSource'`) | P → FULL | S |
| eyebite | P · FORCED_BEHAVIOR | Asleep (Unconscious, будить шкода **або дія іншого**); Panicked (Frightened + щоходу Dash геть; кінець ≥ 60 фт і не бачить); Sickened (Poisoned); щоходу Magic action — нова ціль, крім тих, хто вже встояв | `chooseOne` 3 стани (sleep `breakOnDamage`) | «розбудити», втеча, кінець поза зором, перенаведення | **D**: Asleep `endsOn:['allyHelp']`; 3× `grantCast {cost:'action', label:'Eyebite: …', cast:{resolution: save wis + immunityAfterSave}}`; поза `chooseOne` — грант `forcedAction flee` з **A-LINK**`:'frightened'` (чіпляється лише якщо вибрано Panicked) ⇒ P; **A-LINK** + **A-SIGHT** (`endsOn:'outOfSight', minFeet:60`) | P → FULL | S |
| irresistible-dance | P · FORCED_BEHAVIOR, CHARM_NO_MECHANICS | успіх: до кінця наступного ходу весь рух — танець; провал: Charmed, Speed→0, Disadv Dex saves і атаки, Adv атакам по ній; сейв повторює **дією** | `charmed` + `saveEnds` (авто — баг) | усі модифікатори; сейв дією; гілка успіху | **D**: + `modifyStat speed -100%` (як `hypnotic-pattern`), `flag disadvantage`, `saveDisadvantage dex`, `advantageForAttackers` ⇒ P; **A-LINK** (флаги кінчаються з charmed) + **A-ACTSAVE** (`saveEnds.by:'action'`) + **A-ONSUCCESS** (ефекти на успіх для цілей; спільне з групою C) | P → FULL | S |
| calm-emotions | P · SUPPRESS_OPTION_SCOPE, INDIFFERENT_APPROX | на кожну істоту вибір: (1) Immunity Charmed/Frightened + придушення наявних; (2) Indifferent до обраних, кінець від шкоди собі **або побаченої шкоди союзникам** | `suppressConditions` **поза** вибором (діє і при (2)); (2) = `no_damage_dealt` | придушення в опції; «байдужість» | **A-OPT-SUPPRESS** (`suppressConditions` у `chooseOne`) + **A-INDIFF** (стан «не атакує сторону джерела», `breakOnDamage` + кінець від шкоди союзнику в полі зору) | P → FULL | S |
| enthrall | P · PASSIVE_SKILL_PENALTY | −10 до Perception і Passive Perception; **ті, з ким ви б'єтеся, автоматично встоюють** | `checkDisadvantage perception` (≈ −5) | точний штраф | **D**: `modifyStat checkBonus {skill:'perception', flat:-10}` (читає й `passivePerception`, `roll-check.ts:206`); targeting `side:'all'` | FULL | — |
| glibness | NONE · CHECK_ROLL_FLOOR | Cha-перевірки: замінити кидок на 15; магія правди — † | `mark`+`note` | floor для перевірок | **A-FLOOR**: `rollModifier {roll:'check', mode:'floor', min:15, checkAbility:'charisma'}` | NONE → FULL | S |
| phantasmal-killer | P · DOT_FAIL_SAVE_TIMING | 4d10 (½, успіх — кінець); провал — **Disadv на перевірки й атаки** (не Frightened); кінець ходу — Wis save: провал → урон знову, успіх → кінець | урон + `frightened saveEnds` + `dot linkedToCondition` (тік на старті ходу) | **баг**: frightened дає зайве обмеження руху; тік за провалом сейву | **D**: замінити frightened на грант `{passive: flag disadvantage + checkDisadvantage all, saveEnds wis}` ⇒ P; **A-TICK** (dot `tick:'onFailedSave'`, прив'язка до гранту через **A-LINK**) | P → FULL | S |
| weird | P · DOT_FAIL_SAVE_TIMING | 10d10 (½); Frightened; кінець ходу — сейв: провал → 5d10, успіх → кінець | frightened `saveEnds` + `dot` 5d10 linked | тік за провалом сейву | **A-TICK** | P → FULL | S |
| magic-jar | NONE · POSSESSION_BODY_SWAP | тіло кататонічне; душа в контейнері; Cha save — вселитися в Humanoid ≤ 100 фт (24 год імунітет після успіху); HP/Str/Dex/Con/Speed/чуття — від носія, решта — твоя; смерть носія — сейв | `mark`+`note` | одержимість | **D**: self `applyCondition incapacitated` + `grantCast {cost:'action', label:'Possess', cast:{enemy 100 humanoid, save cha, immunityAfterSave:{hours:24}, effects:[charm affectsHeroes, incapacitated]}}` ⇒ P; **POSSESS** (гібрид статблоку, повернення, смерть) | P → FULL | L |

### 1.4 NARRATIVE (12) — перевірка чесності

| slug | канон | рішення | після |
|---|---|---|---|
| animal-messenger | доставка повідомлення звіром, 25 миль/добу | лишити | NARR |
| awaken | Int 10 + мова; Charmed 30 днів (поза боєм) | лишити | NARR |
| clone | клон за 120 днів | лишити | NARR |
| druidcraft | нешкідливі ефекти; запалити/загасити смолоскип | лишити (світло смолоскипа — нікчемне) | NARR |
| magic-mouth | повідомлення за тригером | лишити | NARR |
| message | шепіт-відповідь 1 раунд | лишити | NARR |
| prestidigitation | дрібниці | лишити | NARR |
| purify-food-and-drink | очищення їжі | лишити | NARR |
| speak-with-animals | розмова зі звірами | лишити | NARR |
| speak-with-dead | 5 питань до трупа | лишити (див. Q4 — суперечить utility-FULL `commune`/`augury`) | NARR |
| **thaumaturgy** | **Booming Voice: Advantage на Intimidation 1 хв**; решта — нешкідливе | **D**: зняти NARR; `chooseOne` [`flag checkAdvantage {skills:['intimidation']}` 10 р., `note` інші опції] | **FULL** |
| **speak-with-plants** | **30-фт еманація: Difficult Terrain з рослин → звичайний, або звичайний → Difficult** на час дії; розмова — NARR-частина | **D**: зняти NARR; template circle 30 на кастері, `zone {terrain:[difficult], rounds:100}` ⇒ P; FULL — коли група B дасть «прибрати складний рельєф» + вибір опції | **P** → FULL (B) |

## 2. Можливості

| ID | розм. | що саме / де | перевикористання | рядки |
|---|---|---|---|---|
| **A-LINK** | S | `linkedToCondition?: true \| ConditionKey` на `grantAbility` і `flag`: чіпляється лише якщо в цілі є стан того ж касту, знімається разом з ним. `spell/cast/grant-ability.ts`, `registry/effects/flags.ts` | `effects/linked-condition.ts` (dot) — та сама функція | fear, eyebite, irresistible-dance, suggestion, mass-suggestion, phantasmal-killer (6) |
| **A-SIGHT** | S | `applyCondition.saveEnds.when:'noSightOfSource'` і `endsOn:'outOfSight' (+minFeet)` — перевірка наприкінці ходу | `seesFrightSource` (`battle/grid/path.ts`), обробка `saveEnds` кінця ходу | fear, eyebite (2) |
| **A-TICK** | S | `dot.tick:'onFailedSave'` — урон у момент проваленого `saveEnds`, а не на старті ходу; для phantasmal-force — `tick:'sourceTurnStart'` | `registry/effects/hp.ts:345`, обробник `saveEnds`. Суміжне з DOT_TIMING групи C (vitriolic-sphere) | weird, phantasmal-killer, phantasmal-force (3) |
| **A-CHARM-IMM** | XS | `applyCharm` пропускає ціль з імунітетом і до `'charm'`, і до `'charmed'` | `registry/effects/control.ts:~127`, `each.ts:immuneTo` | dominate ×3 (+захищає mind-blank) |
| **A-REVEAL** | S | `flag revealed {to:'grantSource'}` — `isRevealed(participants, p, viewer)` враховує глядача | `battle/vision/sight.ts:137` | mind-spike |
| **A-MASK** | S | `flag creatureTypeAs {type}` — читають `matchesTargetFilter` (`battle/spell/target-filter.ts:57`) і умова `targetCreatureType` | — | arcanists-magic-aura |
| **A-FLOOR** | S | дозволити `rollModifier floor` для `check` (+ фільтр `checkAbility`) | `systems/d20/rules/ability-effects.ts:56`, `dice/roll-mods.ts`; знадобиться і Reliable Talent | glibness |
| **A-FIXDC** | S | `resolution.save.dc?: number` (фіксований DC; ціль — сам кастер). Спільне з «save mods» групи C | `spell/cast/outcome-save.ts` | contact-other-plane |
| **A-NOREST** | S | `flag noRestBenefit` (одноразовий, знімається наступним відпочинком) | тригер `rest` (`schema/triggers.ts:89`) | dream |
| **A-INDIFF** | S | стан «байдужий»: не атакує/не наводить шкідливе на сторону джерела (логіка `charmed`, але scope = бік), кінець від шкоди собі або союзнику в полі зору | `attack/assert-allowed.ts:29`, `conditionSourceIds` | calm-emotions |
| **A-OPT-SUPPRESS** | XS | `SuppressConditionsSchema` в опціях `chooseOne` (`spells/model/schema.ts:591`) | наявний `suppressConditions` | calm-emotions |
| **A-ACTSAVE** | S | `saveEnds.by:'action'` — сейв повторюється витратою дії, не автоматично | `escapeDc`-флоу як зразок | irresistible-dance |
| **A-ONSUCCESS** | S | `onSuccessEffects` у `resolution.save` для цілей, що встояли. Спільне з групою C | `outcome-save.ts` | irresistible-dance |
| **ILL-1** | M | ілюзія як зона: `zone.illusion: {study:'investigation'}` → (1) d20-дія **Study** (`systems/d20/rules/actions/{keys,registry,run/handlers}.ts`, `rollCheck` з `needed` = DC заклинання); (2) успіх → глядач у `zone.seenThroughBy[]`; (3) зір і `tiles/derive.ts`/`shadowcast.ts` ігнорують `blocksSight`/`obscured` ілюзорної зони для цих глядачів і для Truesight; (4) вхід у зону = фізичний контакт → автододавання; (5) `revealOnTrigger` для прихованої зони; (6) Study по ефекту на собі (phantasmal-force) знімає ефект | zone `blocksSight`/`move`/`hidden`/`onEnter` (`alarm`, `moonbeam`), `rollCheck` | minor-illusion, silent-image, major-image, programmed-illusion, phantasmal-force (5) |
| **A-DIR** | M | `forcedAction 'moveDirection'` з `direction`, який задає кастер `grantCast {cost:'bonusAction'}`; правило в `directionalMoveBlock` | `forcedAction.direction` (є для `wander`), `grid/path.ts` | compulsion |
| **A-REACTMOVE** | M | `push {feet:'speed', useReaction:true, provokes:true}` — відхід реакцією, що провокує OA | `push` (`schema/effects.ts:645`), система реакцій | dissonant-whispers |
| **A-AURA** | M | `anchoredZone`: радіус до 120, `who.creatureTypes`, `forcedAction` відносно носія, сейв-кінець поза аурою, `immunityAfterSave`. **Область групи B** (AURA_ON_TARGET_BY_CREATURE_TYPE) | `anchoredZone`, `forcedAction` | antipathysympathy |
| **A-MANUAL** | M | тригер здібності «запускає DM» (кнопка в DM-інструментах, ліміт на день) | `abilityUsage`, `battle/dm-tools` | geas |
| **POSSESS** | L | одержимість: гібрид статистик носія і кастера, контейнер, повернення, смерть | `charm`, `transform` | magic-jar |

## 3. Баги даних і знахідки поза метрикою

1. **dominate-beast/person/monster**: `saveEnds: wisdom` — авто-сейв щоходу, канон повторює сейв лише від шкоди (`spells.ts:1895-1940`).
2. **suggestion / mass-suggestion**: нема `breakOnDamage` + `breakOnDamageFrom:'sourceSide'` (у `charm-person` є).
3. **phantasmal-force**: template cube 10 замість однієї цілі; `dealDamage` при касті — канон б'є лише на наступних ходах кастера.
4. **phantasmal-killer**: `frightened` замість «Disadv на перевірки й атаки» — зайве обмеження руху й залежність від зору.
5. **antipathysympathy**: frightened накладається на саму ціль-якір.
6. **project-image**: note «within 500 feet… can cast spells from its position» — канон: 500 миль, кастів із копії немає.
7. **irresistible-dance**: авто-`saveEnds` замість сейву дією.
8. **calm-emotions**: `suppressConditions` поза `chooseOne` — діє і на опцію «байдужість».
9. **enthrall**: `side: enemy` — канон: ті, з ким ви б'єтеся, встоюють автоматично; −10 моделюється як disadvantage (≈ −5).
10. **seeming**: лише союзники; канон — будь-які істоти, невільні з Cha save.
11. **dream**: targeting `enemy range 5` (канон — Special, будь-яка відома істота).
12. **modify-memory**: нема Incapacitated і умов кінця.
13. Поза групою: `hypnotic-pattern` без «розтрусити дією» (`endsOn:['allyHelp']`); `charm-person`/`animal-friendship` без Advantage «якщо б'єтеся» (вердикт FULL — прецедент поблажливий).
14. Невідповідність прецедентів: `tongues`/`comprehend-languages` = FULL, тоді як `message`/`speak-with-animals` = NARR; `commune`/`augury` (askDm) = FULL, а `speak-with-dead` = NARR.
15. `globe-of-invulnerability`: `spellImmunity` без `spellIds` = імунітет до **всіх** заклинань (поза групою, ключ SPELL_LEVEL_FILTER уже є).

## 4. Підсумок групи (54 рядки; зараз FULL 0 / PARTIAL 23 / NONE 19 / NARR 12)

| сценарій | FULL | PARTIAL | NONE | NARR |
|---|---|---|---|---|
| (а) лише D | **14** (alter-self, disguise-self, seeming, hallucinatory-terrain, mirage-arcane, project-image, mislead, nondetection, mind-blank, sequester, planar-binding, modify-memory, enthrall, thaumaturgy) | 26 | 1 (glibness) | 13 (+illusory-script, sending, telepathic-bond; −thaumaturgy, −speak-with-plants) |
| (б) + S/XS | **30** (+dominate ×3, suggestion, mass-suggestion, fear, eyebite, irresistible-dance, calm-emotions, weird, phantasmal-killer, mind-spike, arcanists-magic-aura, glibness, contact-other-plane, dream) | 11 | 0 | 13 |
| (в) + M/L | **41** (+minor/silent/major/programmed-illusion, phantasmal-force [ILL-1], compulsion, dissonant-whispers, antipathysympathy, geas, magic-jar, speak-with-plants [B]) | 0 | 0 | 13 |

Внесок у загальну метрику (знаменник 340 − NARR): NONE групи 19 → 1 → 0; FULL +14 / +30 / +41.

## 5. Питання до власника (рекомендація за замовчуванням)

1. **Утиліті-ілюзії без бойового наслідку** (disguise-self, seeming, hallucinatory-terrain, alter-self «вигляд») — FULL за прецедентом `water-walk`? → **так**.
2. **mirage-arcane**: площа ≥ мапа ⇒ «ілюзія = рельєф мапи, DM малює редактором» — FULL (D)? → **так**, з приміткою в note; інакше — P до спільної можливості рельєфу групи B.
3. **dominate**: перехід боку через `charm` як модель «команд без дії»; ціна Reaction кастера за Reaction цілі не моделюється — приймаємо як FULL? → **так** (рідкісний випадок; можна додати пізніше як S).
4. **NARR-перегляд**: thaumaturgy і speak-with-plants — зняти NARR (є механіка); illusory-script, sending, telepathic-bond — у NARR; speak-with-dead — лишити NARR, хоча `commune`/`augury` (askDm) — FULL → **так**; узгодження tongues/commune ↔ message/speak-with-* — окремо, не в 11d.
5. **suggestion / mass-suggestion**: вільний текст наказу моделювати пресетами (`halt` / `flee` / `approach` / «припини бій» / `askDm`) і вважати FULL? → **так** (DM обирає найближчий пресет; решта — askDm).
6. **Пріоритет можливостей**: A-LINK, A-SIGHT, A-TICK, A-CHARM-IMM дають 11 FULL за ~4 S/XS → брати першими; ILL-1 (M, 5 рядків) — наступна за вигодою; POSSESS (L, 1 рядок) — не брати в 11d.
