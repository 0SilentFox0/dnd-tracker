# Ч11d — перерахунок групи C (бойові райдери, призови, очищення, модифікатори рятівок, upcast у grant, таймові тригери, кубики-бонуси, смайти, решта PARTIAL + 3 NONE-риси): 51 заклинання + 3 риси

Дата: 2026-12-09, гілка `feat/ability-coverage-p11d` (= main `6bbfd94f0`). Код не змінювався. Канон: поле `description` у `data/templates/srd-5.2/{spells,feats}.json`. Дані рядків збираються в `scripts/srd/overrides/spells.ts` (`BASE_SPELL_OVERRIDES`), `spells-riders.ts`, `spells-utility.ts` (`effects(...)` по слагу без префікса), риси — `scripts/srd/overrides/feats.ts`; `chill-touch` і `shocking-grasp` override-у не мають (автоконверт `scripts/srd/convert/spells.ts`), правка = новий ключ у `spells.ts`.

## 0. Що перевірено в коді

- **Вердикти групи застарілі.** `verdicts.json` для srd-5.2 зібрано зі звітів 11-28 (`scripts/srd/build-coverage-verdicts.ts`), а рушій з того часу виріс. Приклади: `bless` записано так само, як `bane` (`modifyStat roll ±1d4` на `attackBonus`/`savingThrow`), а `bane` = FULL. Кидок бонус-кубиків читає `collectModifiers` (`lib/utils/abilities/engine/core/collect-modifiers.ts:220`) → `rollDiceBonuses` у `systems/d20/rules/saves/roll-save.ts:258` і `diceBonusLine` в атаці (`attack/process/run.ts:376`). `summon-dragon` = FULL з `summonInline.scaling/multiattack/abilities`, `death-ward` = FULL з `grantAbility{trigger: lethalDamage, consumeOnUse}`. Отже ключі `DICE_BONUS_ROLL`, `TIMED_TRIGGERED_ABILITY`, `SUMMON_STATBLOCK`/`SUMMON_SCALING` здебільшого вже закриті наявним словником.
- **`grantAbility` у заклинанні** (`lib/utils/spells/model/schema.ts:348`): ability з `trigger` (`turnStart|turnEnd|hit|miss|attack|damageTaken|spellCast|lethalDamage|…`, `lib/utils/abilities/schema/triggers.ts`), `condition`, `limits.chance|perTurn`, `save`, плюс `useCasterDc`, `consumeOnUse`, `saveEnds`, `markers`, `modifiers`.
- **`hitRider`** (`schema.ts:328`, рушій `lib/utils/battle/attack/process/hit-rider.ts`): `extraDice`/`upcastDice`/`maxDice`, `save.onFail[]` (≤3 ефекти, `riderSave` :85). Безумовних ефектів на влучання (`onHit`), умови на тип цілі й переваги на рятівку **немає**.
- **`grantCast`** (`schema.ts:318`, `lib/utils/battle/spell/cast/grant-cast.ts:53`): грант **не зберігає рівень слота каста**, а в `InlineCastSchema` (`schema.ts:298`) немає `upcastDice`. Тому upcast і cantrip-тіри в grant-атаках не ростуть. У `chooseOne` (`schema.ts:591`) `grantCast` не входить, max 10 опцій.
- **`cleanse`** (`effects.ts:563`, `registry/effects/state/index.ts:315`) знімає **всі** debuff, а з `includeConditions` ще й **усі** стани. Фільтра за станом чи джерелом і «одного на вибір» немає.
- **Умова `targetCreatureType`** завжди дивиться на `eventTarget` (`registry/conditions.ts:413`), поля `who` немає (у `targetSize` воно є).
- **`saveAdvantage`** має `vsTags` (лише `breath|concentration`, `kinds.ts:16`) і `vsCreatureTypes`, але не «проти стану». **`disadvantageForAttackers.vsCreatureTypes`** вже читається (`attack/bonus-math.ts:164`).
- **`spellImmunity`** без `spellIds` дає імунітет до **всіх** заклинань (`lib/utils/battle/spell/spell-immunity.ts:22`), фільтра за рівнем немає. `spellTargeting.maxLevel` є, але це інший прапорець.
- **Зони**: `zoneSchema` (`zone-schema-factory.ts:18`) має `onEnter/onExit/onTurnStart/onTurnEnd/onMove`, `move{feet, by: action|bonusAction|drift}`, `light`, `suppress`. `anchoredZone` (`zone-schema.ts:47`) має лише `onEnter/onTurnStart`, без terrain. `summonInline.aura` теж має лише `onEnter/onTurnStart`.
- **Інше наявне**: прапорці `noHealing`, `revealed`, `advantageForAttackers`, `resistance` (`damageType: 'all'` читається), `damageReduction{amount, damageTypes, perTurn}`. Ефекти `leaveMap ethereal|banish`, `breakConcentration{target:self}`, `when` з `targetDead`/`targetSize`/`actorIsEnemy`. `summon{unitId, at:'target'}` (`schema/summon.ts`), `weaponOverride` у `chooseOne`, `applyCondition.saveEnds.tally` (3/3 → стан), умова `no_hostile_spells` (`spell/targeting/resolve.ts:240`). Механізм додаткового ходу `actionFlags.hasExtraTurn` є, але лише наприкінці раунду і лише один хід (`turn/advance-turn.ts:268`).

## 0.1 Розбіжність 116/38 проти 117/37 — це `slow`

Вердикт `slow` = PARTIAL, але класифікатор дає `noteOnly` → NONE. **Це не mark+note-only.** `collectEffect` для `grantAbility` дивиться лише на `ability.effects` (`scripts/content/lib/load.ts:46-50`) і ігнорує `modifiers` (speed −50 %, armor −2, Dex save −2) та `markers` (`no_reaction`, `action_or_bonus`, `one_attack`). У `slow` ability.effects = одна `note`, тож увесь реальний рядок стає note-only. Фікс інструмента (S, 3 рядки): у гілці `grantAbility` також збирати `e.modifiers`, а непорожні `markers` рахувати як механіку. Інших рядків із тим самим профілем у групі немає (`sanctuary`, `death-ward`, `invisibility` мають у ability реальні ефекти).

Два PARTIAL без ключів: `dragons-breath` (ключі не дописали у звіті 11-28; реально бракує вибору типу й upcast у grant) і `resilient-sphere` (у звіті позначено `[bug]`, тобто «виражається даними»).

## 1. Рядки

Позначки: **D** = лише дані/вердикт; ID = можливість із §2. Вердикт після = після запропонованого (а не лише D).

| slug | зараз | канон: бойове ядро | рушій зараз (дані) | бракує | пропозиція | після | розмір |
|---|---|---|---|---|---|---|---|
| antimagic-field | P · SUPPRESS_AC_SPEED | аура 10 фт: ні каста, ні магічних ефектів, предмети не працюють, ззовні не націлити, AoE не заходить, телепорт заборонено | `anchoredZone suppress: magic` + `disable_spell_casting` | придушення запечених бонусів предметів (AC/speed), блок заклинань ззовні, телепорт | SUPPRESS-BAKED + SPELL-LEVEL-FILTER (maxLevel 9) | FULL | M |
| aura-of-life | P · TARGET_FILTER_STATE | 30 фт: Resistance necrotic, HP max не зменшується, союзник на 0 HP на старті ходу +1 HP | resistance раз на касті цілям у радіусі; `anchoredZone onTurnStart heal 1 revive` **усім** союзникам | лікування лише тим, хто на 0 HP (баг: +1 HP усім щоходу); аура не рухається; HP max lock | D: в `anchoredZone` `onEnter/onTurnStart` → `flag resistance necrotic 1 раунд` + `when targetHasCondition unconscious → heal 1 revive`; MAXHP-LOCK | FULL | D+S |
| bless | P · DICE_BONUS_ROLL | +1d4 до атак і рятівок, 3 цілі, +1 за рівень | `modifyStat roll +1d4` ×2, `upcastTargets 1` | — (як у `bane`, FULL) | D: лише вердикт | FULL | — |
| blink | P · TIMED_TRIGGERED_ABILITY | в кінці кожного свого ходу d6: 4–6 → на Ethereal до старту наступного ходу | `leaveMap ethereal 1 раунд` одразу при касті | тригер кінця ходу, шанс | D: `grantAbility{target:self, trigger: turnEnd, limits.chance: 50, effects:[leaveMap ethereal 1 раунд]}`, 10 раундів | FULL | D |
| chill-touch | P · NO_HEALING_DEBUFF | 1d10 necrotic, не лікується до кінця твого наступного ходу | лише шкода | заборона лікування | D: `flag noHealing` 1 раунд (новий ключ у `spells.ts`) | FULL | D |
| chromatic-orb | P · CONDITIONAL_CHAIN | 3d8 обраного типу; дубль на кубиках → стрибок на ціль у 30 фт; upcast = кількість стрибків | `chooseOne` 6 типів, атака | стрибок за умовою кидка | ORB-LEAP | FULL | M |
| conjure-animals | P · AURA_TURN_END, PACK_STR_ADV | зграя, яку ти рухаєш на 30 фт разом зі своїм рухом; Dex save 3d10, коли зграя підходить, хтось входить або **закінчує хід** у 10 фт; 1×/хід; Adv на Str save поруч зі зграєю | `summonInline` (AC 10, hp null) з `aura onEnter/onTurnStart` | кінець ходу, вільний рух, Str adv | D: замінити на `targeting.zone` (коло 15 фт, `onEnter`+`onTurnEnd` Dex save, side enemies) + `flag saveAdvantage strength` на себе (див. Q3); ZONE-MOVE-FREE (група B) | FULL | D+S |
| conjure-celestial | P · CHOICE_PER_TARGET | циліндр 10 фт: на кожну істоту обираєш Healing (4d12+mod) або Searing (Dex 6d12 radiant); рухається на 30 фт; вхід/кінець ходу; яскраве світло | `heal` 4d12+mod усім у шаблоні | шкода ворогам, зона з тригерами, рух | D: `targeting.zone{light: bright, onEnter, onTurnEnd}` з `when` союзник→heal / ворог→damage; ZONE-SIDE-SPLIT + ZONE-MOVE-FREE | FULL (Q1) | S |
| conjure-fey | P · PERSISTENT_COMPANION, UPCAST_GRANT | атака 3d12+mod psychic + Frightened; далі BA: телепорт духа на 30 фт і атака | атака при касті + `grantCast` BA (range 35) | upcast grant-атаки | UPCAST-GRANT; позиція духа ≈ range 35 від кастера (прийнятне спрощення) | FULL | S |
| conjure-minor-elementals | P · TIMED_TRIGGERED_ABILITY, CONDITION_DISTANCE | **2024:** emanation 15 фт; твої атаки по цілях у ній +2d8 (acid/cold/fire/lightning на вибір); difficult terrain для ворогів; upcast +1d8 | **баг: версія 2014**, призов 2 елементалів зі Slam | усе | D: `anchoredZone 15 фт enemies onEnter/onTurnStart → mark cme 1 раунд` + `damageBonus roll +2d8 perMark cme target self` (патерн `hunters-mark`); далі anchored terrain (група B) + DAMAGE-BONUS-TYPE/upcast | FULL | D+S+B |
| contagion | P · SAVE_ADVANTAGE_VS_CONDITION | Con save: 11d8 + Poisoned; Disadv на рятівки обраної характеристики, поки Poisoned; 3/3 tally; зняття Poisoned вимагає Con save | шкода + poisoned із tally 3/3 | вибір характеристики і disadv, прив'язка до стану, опір лікуванню | D: `chooseOne` 6× `flag saveDisadvantage`; LINK-TO-CONDITION + CURE-SAVE | FULL | S |
| delayed-blast-fireball | P · DELAYED_EFFECT | намистина: вибух при кінці заклинання, 12d6 +1d6 за кожен твій кінець ходу; дотик/кидок | миттєвий 12d6 | відкладений вибух, що накопичує шкоду | DELAYED-BEAD (на базі `burst` + зони) | FULL | M |
| dispel-evil-and-good | P · CONDITIONAL_DISADV…, TIMED_… | Disadv атакам celestial/elemental/fey/fiend/undead; Break Enchantment (зняти charm/fright, кінець); Dismissal (Cha save → додому, кінець) | `conditionImmunity charmed/frightened` (**не канон**) + непрочитаний mark + note | типи атакуючих, обидві функції | D: `disadvantageForAttackers vsCreatureTypes[5]`; `grantCast` action ×2: Dismissal (`filter.creatureTypes`, Cha save, `leaveMap banish` + `breakConcentration self`), Break (`cleanse` charmed/frightened + `breakConcentration self`); CLEANSE-FILTER | FULL | S |
| dispel-magic | P · DISPEL_BY_LEVEL | закінчує заклинання ≤3 рівня (або ≤ слота), вище — перевірка DC 10+рівень; ціль будь-яка | `cleanse includeBuffs+Conditions` ворогу (знімає й не-магічне) | рівень ефекту, перевірка, ціль-союзник | DISPEL-BY-LEVEL | FULL | M |
| divine-smite | P · TARGET_TYPE_DAMAGE_BONUS | +2d8 radiant, +1d8 проти fiend/undead | `hitRider 2d8 upcast` | +1d8 за типом | RIDER-EXTRA-VS | FULL | S |
| dragons-breath | P · (ключів немає) | ціль: Magic action → конус 15 фт Dex 3d6 обраного типу (5), upcast +1d6 | `grantCast eventTarget`, лише fire | вибір типу, upcast | CHOICE-GRANT + UPCAST-GRANT | FULL | S |
| enlargereduce | P · SIZE_CHANGE | Enlarge: розмір +1, Adv Str check/save, +1d4 шкоди; Reduce: −1, Disadv, −1d4; непогодна ціль робить Con save | лише Enlarge союзнику | Reduce, розмір | D: `chooseOne` [enlarge-пакет, reduce-пакет (`roll -1d4`, `saveDisadvantage strength`, `checkDisadvantage athletics`)]; SIZE-CHANGE | FULL | M |
| ensnaring-strike | P · SAVE_MOD_BY_CREATURE_TYPE, SUMMON_SCALING | на влучання Str save (Large+ з Adv) → Restrained, 1d6/хід, Athletics vs DC; upcast +1d6 | `hitRider save → restrained escapeDc + dot linked` | Adv за розміром, upcast dot | RIDER-SAVE-ADV + RIDER-ON-HIT (upcast ефектів райдера) | FULL | S |
| find-familiar | P · PERSISTENT_COMPANION | фамільяр-статблок форми, не атакує, свої ходи, **доставляє touch-заклинання реакцією**; телепатія/органи чуття † | `summonInline` tiny AC12 hp1 | форми, доставка дотику | D: `chooseOne` форм через `summon unitId` (бібліотечні Bat/Cat/Owl…, `startCondition` без атак); CAST-VIA-COMPANION | FULL | M |
| find-steed | P · MOUNT_RIDING | Otherworldly Steed (AC 10+L, HP 5+10L, slam 1d8+L, риса за типом), спільна ініціатива, **контрольований скакун** | `summonInline` зі старими статами | скейлінг (D), верхова їзда | D: `summonInline.scaling` (як `summon-dragon`) + `chooseOne` 3 типи; MOUNT | FULL | L |
| finger-of-death | P · ON_KILL_SUMMON | 7d8+30 necrotic; гуманоїд, убитий ним, встає зомбі під твоїм контролем | шкода | підняття зомбі | D: `when all[targetDead, targetCreatureType humanoid] → summon unitId srd-2024_zombie at: target` (перевірити, що `when` бачить смерть після `dealDamage` у тому ж касті) | FULL | D |
| flame-blade | P · UPCAST_GRANT | Magic action: melee spell attack 3d6+mod fire; світло 10/10; upcast +1d6 | `grantCast` атака | upcast, світло | D: `emitLight 10/10 self`; UPCAST-GRANT | FULL | S |
| globe-of-invulnerability | P · SPELL_LEVEL_FILTER | 10 фт, нерухомий: заклинання ≤5 рівня ззовні без ефекту; upcast +1 рівень | `spellImmunity` **без фільтра** (імунітет і до союзних баффів) + непрочитаний mark | ліміт рівня, область | SPELL-LEVEL-FILTER (`maxLevel`, upcast) + цілі-союзники в 10 фт на касті | FULL (Q5) | S |
| goodberry | P · CONSUMABLE_ITEMS_CREATED | 10 ягід, BA з'їсти → 1 HP; харчування † | `grantCast` 10 uses у кастера (годує кастер своєю BA) | їсть сам власник ягоди | D: `targeting area ally ≤10` + `grantCast target: eventTarget, uses 1, self-heal 1` (розподіл ягід на касті) | FULL (Q4) | D |
| greater-restoration | P · CLEANSE_FILTER, ABILITY_SCORE_DRAIN | одне на вибір: 1 рівень Exhaustion / Charmed або Petrified / прокляття / зниження характеристики / зниження HP max | `cleanse` усього | вибір одного, точкові зняття | CLEANSE-FILTER (`pick: one` + exhaustion −1 + reduce-ефекти `maxHpBoost`/stat-drain) | FULL | S |
| heal | P · CLEANSE_FILTER | 70 HP, знімає Blinded/Deafened/Poisoned, upcast +10 | `heal 70` | зняття 3 станів, upcast | CLEANSE-FILTER + HEAL-UPCAST | FULL | S |
| holy-aura | P · TIMED_TRIGGERED_ABILITY | 30 фт: Adv на всі рятівки, Disadv атакам по них; fiend/undead, що влучив melee, робить Con save або Blinded | обидва прапорці на цілях | відплата | D: `grantAbility{trigger: hit role target attackKind melee, condition: тип атакуючого, useCasterDc, save con → applyCondition blinded eventActor 1 раунд}`; CT-WHO | FULL (Q5) | S |
| lesser-restoration | P · CLEANSE_FILTER | один стан: Blinded/Deafened/Paralyzed/Poisoned | `cleanse` усього | фільтр | CLEANSE-FILTER | FULL | S |
| mass-heal | P · DIVIDED_HEAL_POOL | 700 HP **разом**, розподіл; знімає Blinded/Deafened/Poisoned | 700 **кожному** + `cleanse` усього | пул, фільтр | HEAL-POOL + CLEANSE-FILTER | FULL | S |
| mirror-image | P · DECOY_INTERCEPT | 3 дублі; на влучання d6 за кожен, ≥3 → влучає дубль; ігнорують сліпі/blindsight/truesight | `disadvantageForAttackers` (наближення) | механіка дублів | DECOYS | FULL | M |
| phantom-steed | P · SUMMON_STATBLOCK, MOUNT_RIDE | 1 хв каст: Riding Horse зі Speed 100, 13 миль/год; зникає від шкоди | `summonInline` AC11 hp13 | суть — подорож | D: `executionMode: utility` (прецедент `water-walk`); їзда в бою → MOUNT | FULL (Q2) | D |
| planar-ally | P · SUMMON_STATBLOCK | 1 хв каст, торг і плата, істота на вибір GM | `summonInline` ad hoc + note | суть — переговори | D: `utility` + `askDm` (прецедент `locate-object`); у бій істоту додає DM з бібліотеки | FULL (Q2) | D |
| prayer-of-healing | P · REST_BENEFIT_GRANT | 1 хв: до 5 істот отримують Short Rest і 2d8 HP (без mod), раз до Long Rest | `heal 2d8 + addAbilityMod` (**mod не канон**) | короткий відпочинок | D: прибрати `addAbilityMod`; REST-GRANT | FULL | S |
| prismatic-spray | P · RANDOM_TABLE_PER_TARGET | конус 60 фт, Dex; на кожну ціль d8: 5 типів по 12d6 / Restrained→tally→Petrified / Blinded→план / два промені | **1d8 lightning** (сміття) | уся таблиця | D: `randomOf` 7 опцій (5× `dealDamage 12d6`, restrained + `saveEnds tally 3/3 → petrified`, blinded + `saveEnds wis`), `dice 12 d6`; RANDOM-PER-TARGET, якщо `randomOf` кидається раз на каст (перевірити) | FULL | S |
| produce-flame | P · UPCAST_GRANT | BA: полум'я (світло 20/20); Magic action: атака 1d8 fire; cantrip-тіри | **баг: шкода вже при касті** (BA) + `grantCast` | тіри для grant-атаки | D: прибрати `dealDamage`/attack з каста, `targeting self`; UPCAST-GRANT (cantrip-тіри) | FULL | S |
| protection-from-poison | P · SAVE_ADVANTAGE_VS_CONDITION | знімає Poisoned; Adv на рятівки проти Poisoned; Resistance poison | лише resistance | зняття, Adv проти стану | CLEANSE-FILTER + SAVE-VS-CONDITION | FULL | S |
| reincarnate | P · BODY_CHANGE_TABLE | 1 год, мертвий ≤10 днів → нове тіло з таблиці видів | `heal 1 revive` у бою (1-годинний каст) | суть позабойова | D: `utility` + `askDm` (таблиця d10 в описі) | FULL | D |
| remove-curse | P · CURSE_MODEL | знімає всі прокляття; розрив attunement † | `cleanse` усього | що таке «прокляття» | CLEANSE-FILTER (`spellIds`: bestow-curse, hex…) | FULL (Q6) | S |
| resilient-sphere | P · (ключів немає) | Large і менше; Dex save (непогодна); нічого не проходить, імунітет до шкоди ззовні, всередині не шкодить назовні; котиться на ½ Speed | `immobilized` + без атак | ½ speed, імунітет, заклинання, ціль-союзник | D: `speed −50 %`, `resistance all 100`, `spellImmunity`, `no_hostile_spells`, `filter.sizes.max: large` (стосується бар'єрів групи B) | FULL | D |
| resistance | P · CHOICE_AT_CAST | обраний тип (11): −1d4 шкоди, 1×/хід | `damageReduction 1d4` **будь-якого** типу | вибір типу | D: `chooseOne` 11× `damageReduction{damageTypes:[t]}`; CHOICE-GRANT (ліміт `chooseOne` 10 → 12) | FULL | S |
| sanctuary | P · ATTACK_REDIRECT_SAVE | хто атакує/б'є заклинанням, робить Wis save або змінює ціль чи втрачає дію; кінець, якщо ціль атакує/кастує/**шкодить** | `disadvantageForAttackers` + mark + кінець на атаку/каст | шлюз-рятівка, кінець на шкоду | D: третій `grantAbility` `damageTaken role source → endEffect`; ATTACK-GATE-SAVE | FULL | M |
| searing-smite | P · RIDER_UNCONDITIONAL_EFFECT | +1d6 fire на влучання; на старті кожного ходу цілі 1d6, потім Con save, успіх = кінець; upcast усієї шкоди | `hitRider save → dot` (рятівка одразу при влучанні) | безумовний ефект, порядок | RIDER-ON-HIT: `onHit [applyCondition custom searing saveEnds con, dot linked]` | FULL | S |
| shillelagh | P · WEAPON_DAMAGE_TYPE_CHOICE | закл. характеристика, d8→2d6, Force або звичайний тип | `weaponOverride` без типу | вибір force | D: `chooseOne` [`weaponOverride … damageType force`, той самий без типу] | FULL | D |
| shining-smite | P · HIT_RIDER_TARGET_EFFECTS | +2d6 radiant; до кінця заклинання ціль світиться 5 фт, атаки по ній з Adv, Invisible не діє | `hitRider 2d6` | ефекти на ціль | RIDER-ON-HIT: `onHit [advantageForAttackers, revealed, emitLight 5]` | FULL | S |
| shocking-grasp | P · OPPORTUNITY_ATTACK_BLOCK | 1d8 lightning, ціль без OA до старту свого ходу | лише шкода | блок OA (`no_reaction` — надмірний) | NO-OA | FULL | S |
| simulacrum | P · SUMMON_STATBLOCK | копія Beast/Humanoid, ½ HP max, Construct, слухається | `summonInline` ad hoc + note | копія статблока | SUMMON-COPY (`summon copyOf: target`, hp ½) | FULL | M |
| slow | P (клас.: NONE) · SAVE_MOD_BY_CREATURE_TYPE (ключ хибний) | ½ Speed, −2 AC і Dex save, без реакцій, дія АБО BA, 1 атака, 25 % провал соматичних заклинань; Wis save наприкінці ходу | усе, крім 25 % | провал каста | фікс класифікатора (§0.1) + SPELL-FAIL | FULL | S |
| time-stop | P · EXTRA_TURNS | 1d4+1 ходів поспіль; кінець, якщо зачепиш когось іншого або відійдеш на 1000 фт | `grantAction 2 extraActions` | ходи поспіль, умова кінця | EXTRA-TURNS | FULL | M |
| true-strike | P · EXTRA_DAMAGE_TYPE_SPLIT | атака закл. характеристикою; тип radiant або звичайний; тіри +Nd6 **radiant** | `weaponOverride damageType radiant` (примусово) | вибір типу при radiant-додатку | D: `chooseOne` 2× `weaponOverride`; EXTRA-DMG-TYPE | FULL | S |
| vitriolic-sphere | P · DOT_TIMING | 10d4 (½ на успіху); провал → ще 5d4 **в кінці наступного ходу** | `dot 5d4 1 раунд` (на старті ходу, і, ймовірно, також на успіху) | таймінг, лише на провалі | DOT-TIMING | FULL | S |
| wish | P · OOC_UTILITY | дублювання ≤8 рівня (ядро); Instant Health собі + 20 істотам; resistance; immunity; Roll Redo; stress (1d10×рівень за касти, Str 3); reshape = GM | `grantSpell ≤8` ✓; **не канон**: `restoreSpellSlot 3`, `grantAction`; heal лише себе | більшість опцій | D: прибрати 2 неканонічні опції, Instant Health = союзники ≤20 + CLEANSE-FILTER; WISH-PACK (Roll Redo через наявний механізм перекидання, stress-тригер `spellCast`); reshape † (GM) | FULL | M |

**Риси (NONE, `abilities: []`, `scripts/srd/overrides/feats.ts:218,359,127`)**

| slug | канон | що дає рушій без нового коду | бракує | пропозиція | після | розмір |
|---|---|---|---|---|---|---|
| boon-of-the-night-spirit | BA: Invisible у Dim/Dark, кінчається після будь-якої дії/BA/реакції; Resistance до всього, крім psychic/radiant, у Dim/Dark | `trigger: bonusAction` + `condition inLight self dim/dark` → `applyCondition invisible`; resistance через `turnStart` + `inLight` → 11× `flag resistance` на 1 раунд (обхід) | `passive` з `inLight` заборонено валідатором (`ability.ts`, `passiveInLight`); кінець Invisible на будь-якій дії | LIGHT-PASSIVE + COND-ENDS-OWN-ACTION | FULL | 2×S |
| grappler | на влучання Unarmed Strike у дії Attack також Grapple (1×/хід); Adv по істоті, яку **ти** тримаєш; тягнути без подвійної ціни руху | `flag advantage` з `targetHasCondition grappled` (без «тобою»); `trigger hit` + `applyCondition grappled escapeDc` (без рятівки 2024) | `bySelf` для стану, рятівка grapple з DC за формулою, «drag free» (`systems/d20/rules/actions/movement.ts:90` `planDrag`) | HAS-COND-BY-SELF + GRAPPLE-ON-HIT + DRAG-FREE | FULL | 3×S |
| boon-of-dimensional-travel | після дії Attack або Magic телепорт на 30 фт | `trigger: attack phase after` / `spellCast after` + `perTurn 1` є; ефекту телепорту себе в ability немає (`teleportSelf` лише для заклинань), `perform: spell` працює лише для легендарних (`spell/resolve-source.ts:39`) | телепорт із вибором клітинки після дії | ABILITY-TELEPORT | FULL | M |

Найдешевші 2 з 3: **boon-of-the-night-spirit** (майже D + 2 малі прапорці) і **grappler** (3 малі S). `boon-of-dimensional-travel` потребує інтерактивного вибору клітинки після дії (новий prompt-флоу), тому M.

## 2. Можливості

Спершу перевикористання: усе нижче розширює наявні ефекти, нових підсистем немає, крім позначених M/L.

| ID | розмір | що саме (де) | рядки |
|---|---|---|---|
| CLS-FIX | S (інструмент) | `scripts/content/lib/load.ts:46` — `grantAbility`: збирати `modifiers`, `markers` = механіка | slow (+1 у метриці) |
| RIDER-ON-HIT | S | `hitRider.onHit: NonRandomEffect[] (≤4)` без рятівки; застосування — та сама петля, що в `riderSave` (`attack/process/hit-rider.ts:126`). Зберігати рівень слота в rider-стані й додавати `upcastDice` до dice-сум `dot`/`dealDamage` у `onHit`/`onFail` | searing-smite, shining-smite, ensnaring-strike (upcast) |
| RIDER-EXTRA-VS | S | `hitRider.extraVs: {creatureTypes[], dice}` у `riderDamage` (`hit-rider.ts:150`), тип із `creatureTypeIn` (як `bonus-math.ts:170`) | divine-smite |
| RIDER-SAVE-ADV | S | `hitRider.save.advantageIf: Condition` (`targetSize min large`), прокинути mode в `savesOf().roll` | ensnaring-strike |
| UPCAST-GRANT | S | `applyGrantCasts` (`spell/cast/grant-cast.ts:72`) пише `castLevel` каста в `SpellGrant`; `InlineCastSchema` + `upcastDice` і cantrip-тіри (та сама формула, що в основному касті) | conjure-fey, dragons-breath, flame-blade, produce-flame |
| CHOICE-GRANT | S | `chooseOne.options` + `GrantCastSchema`; max 10 → 12 (`schema.ts:591-607`) | dragons-breath, resistance |
| CLEANSE-FILTER | S | `cleanse.{conditions?: string[], spellIds?: string[], pick?: 'one', exhaustion?: 1, reductions?: true}` у `applyCleanse` (`registry/effects/state/index.ts:315`); `pick one` = діалог вибору, як у `chooseOne` | lesser/greater-restoration, heal, mass-heal, protection-from-poison, remove-curse, dispel-evil-and-good, wish |
| SAVE-VS-CONDITION | S | `saveAdvantage.vsConditions[]`; `roll-save.ts:51` отримує стан, що накладається або знімається (поряд із `vsTags`) | protection-from-poison |
| LINK-TO-CONDITION | S | узагальнити `dot.linkedToCondition` (`registry/effects/hp.ts:345`) на `flag`/`modifyStat` | contagion |
| CURE-SAVE | S | `applyCondition.cureSave: ability`: `cleanse`/`endEffect` цього стану вимагає рятівки | contagion |
| CT-WHO | S | `targetCreatureType.who` (`registry/conditions.ts:413`, як у `targetSize`) | holy-aura (+ корисно A/B) |
| ZONE-SIDE-SPLIT | S | умова `isAllyOf: 'caster'` для `when` у тригерах зони (або `ZoneTrigger.allyEffects`) | conjure-celestial |
| ZONE-MOVE-FREE | S | `zone.move.by: 'withCasterMove'` (`zone-schema-factory.ts:13`) — **група B** | conjure-animals, conjure-celestial |
| MAXHP-LOCK | S | прапорець `maxHpLock`: `maxHpBoost reduce` не діє | aura-of-life |
| HEAL-UPCAST | S | `heal.upcastAmount` (дзеркало `tempHp.upcastAmount`) | heal |
| HEAL-POOL | S | `heal.pool: true`: сума ділиться між цілями, авто «найпоранінішим першим» або ручний розподіл у діалозі | mass-heal |
| SPELL-LEVEL-FILTER | S | `spellImmunity.maxLevel` (+ upcast), `participantImmuneToSpell(…, level)` (`spell/spell-immunity.ts:7`) | globe, antimagic-field |
| REST-GRANT | S | ефект `grantRest: 'short'` на цілі (аркушевий флоу відпочинку) + ліміт «до long rest» | prayer-of-healing |
| RANDOM-PER-TARGET | S | `randomOf.perTarget: true` (якщо зараз кидається раз на каст) | prismatic-spray |
| NO-OA | S | стан `no_opportunity_attacks`, що читає пропозиція OA (`battle/reaction/offers.ts`) | shocking-grasp |
| SPELL-FAIL | S | прапорець `spellFailure{percent, somaticOnly}`, перевірка на старті каста | slow |
| EXTRA-DMG-TYPE | S | `weaponOverride.extraDamageType` | true-strike |
| DOT-TIMING | S | `dot.tick: 'turnEnd'` + не накладати на успіху при `onSuccess: half` | vitriolic-sphere |
| DAMAGE-BONUS-TYPE | S | `damageBonus.damageType` (+ `chooseOne` типу) і upcast для `roll` | conjure-minor-elementals |
| LIGHT-PASSIVE | S | дозволити `passive` + `inLight` (`collectModifiers` отримує карту світла) — зараз заборонено валідатором | boon-of-the-night-spirit |
| COND-ENDS-OWN-ACTION | S | `applyCondition.endsOn: 'ownAction'` (`CONDITION_ENDS_ON`, `kinds.ts:47`) | boon-of-the-night-spirit (+ sanctuary/invisibility спростило б) |
| HAS-COND-BY-SELF / GRAPPLE-ON-HIT / DRAG-FREE | 3×S | `targetHasCondition.bySelf`; ефект grapple з рятівкою DC за формулою (рушій grapple d20); прапорець для `planDrag` | grappler |
| ORB-LEAP | M | `resolution.attack.leap{on: 'doubles', feet: 30, max: slotLevel}`, одна ціль один раз | chromatic-orb |
| DELAYED-BEAD | M | намистина-зона з лічильником шкоди (+1d6 на кінець ходу кастера), вибух на кінці концентрації / дотику (на базі `burst`) | delayed-blast-fireball |
| DISPEL-BY-LEVEL | M | `ActiveEffect.spellLevel` + `cleanse{spellsOnly, autoLevel, check}` | dispel-magic |
| SIZE-CHANGE | M | перевизначення розміру учасника (клітинки, ліміти grapple/shove) | enlargereduce |
| CAST-VIA-COMPANION | M | touch-заклинання з точки фамільяра (реакція фамільяра) | find-familiar |
| MOUNT | L | верхова їзда (контрольований скакун, спільний рух/ініціатива) | find-steed (phantom-steed у бою) |
| DECOYS | M | прапорець `decoys{count, threshold}`: на влучання d6 за кожен дубль, без ефекту проти blinded/blindsight/truesight | mirror-image |
| ATTACK-GATE-SAVE | M | перед атакою/ворожим заклинанням атакуючий робить Wis save (DC кастера), інакше втрачає або змінює ціль; не проти AoE | sanctuary |
| SUMMON-COPY | M | `summon.copyOf: 'target'` з `hpPercent: 50`, тип Construct | simulacrum |
| EXTRA-TURNS | M | N ходів поспіль одразу (на базі `hasExtraTurn`, `turn/advance-turn.ts:268`), кінець при ефекті на іншу істоту | time-stop |
| SUPPRESS-BAKED | M | придушення запечених бонусів магічних предметів в аурі (`suppressionFilter` зараз бачить лише timed) | antimagic-field |
| WISH-PACK | M | Roll Redo (перекидання останнього кидка, механізм як у Lucky/Boon of Fate), stress (`grantAbility spellCast → 1d10×рівень`, Str 3), resistance/immunity-опції | wish |
| ABILITY-TELEPORT | M | `teleportSelf` в ability-ефектах + вибір клітинки (`ability.aim`) після тригера | boon-of-dimensional-travel |

## 3. Баги даних і знахідки поза метрикою

- **Класифікатор**: `slow` = NONE через ігнор `grantAbility.modifiers/markers` (§0.1).
- **Неканонічні або шкідливі дані**: `conjure-minor-elementals` (статблок 2014 замість аури 2024); `produce-flame` (шкода вже при BA-касті — безкоштовна атака); `prayer-of-healing` (`addAbilityMod` не канон); `wish` (`restoreSpellSlot 3`, `grantAction` не канон, Instant Health лише собі); `prismatic-spray` (1d8 lightning); `dispel-evil-and-good` (`conditionImmunity` не канон, mark не читається); `blink` (зникає одразу на касті); `reincarnate` (бойове воскресіння за 1-годинний каст); `time-stop` (2 дії замість ходів).
- **Надмірне застосування**: `globe-of-invulnerability` (`spellImmunity` до всіх заклинань, також союзних); `aura-of-life` (+1 HP усім союзникам щоходу); `mass-heal` (700 кожному); `cleanse` в lesser/greater-restoration, remove-curse, dispel-magic, power-word-heal знімає всі стани й debuff; `resistance` зменшує шкоду будь-якого типу; `mirror-image` дає Disadv усім атакам.
- `searing-smite`: рятівка одразу на влучанні, а має бути на старті ходів цілі після шкоди.
- `vitriolic-sphere`: `dot` 5d4, імовірно, накладається й на успіху (перевірити при DOT-TIMING).
- `conjure-celestial`: усім у циліндрі лише лікування, шкоди немає.
- Ключ `SAVE_MOD_BY_CREATURE_TYPE` у `slow` хибний (у каноні такого немає); у `antimagic-field` ключ `SUPPRESS_AC_SPEED` фактично означає «запечені бонуси предметів».
- Утиліта/NARR: нових NARRATIVE у групі немає. 3 рядки (`phantom-steed`, `planar-ally`, `reincarnate`) переводяться в `utility` за прецедентом.

## 4. Підсумок групи (51 заклинання за класифікатором: 50 P + 1 N; 3 риси N)

| сценарій | заклинання FULL / PARTIAL / NONE / NARR | риси FULL / PARTIAL / NONE |
|---|---|---|
| зараз | 0 / 50 / 1 / 0 | 0 / 0 / 3 |
| (а) лише D (+ CLS-FIX) | **10** / 41 / 0 / 0 — bless, blink, chill-touch, finger-of-death, goodberry, phantom-steed, planar-ally, reincarnate, resilient-sphere, shillelagh | 0 / 2 / 1 (night-spirit, grappler → P) |
| (б) + усі S | **38** / 13 / 0 / 0 (+28: aura-of-life, conjure-animals, conjure-celestial, conjure-fey, contagion, dispel-evil-and-good, divine-smite, dragons-breath, ensnaring, flame-blade, globe, greater/lesser-restoration, heal, holy-aura, mass-heal, prayer, prismatic, produce-flame, protection-from-poison, remove-curse, resistance, searing/shining-smite, shocking-grasp, slow, true-strike, vitriolic) | 2 / 0 / 1 |
| (в) + усі M/L | **50** / 1 / 0 / 0 (conjure-minor-elementals чекає anchored terrain групи B; з ним 51) | 3 / 0 / 0 |

Внесок у метрику: (а) +10 FULL і −1 NONE, (б) +38 FULL, (в) +50…51 FULL. Найвигідніші S за кількістю рядків: CLEANSE-FILTER (8), UPCAST-GRANT (4), RIDER-ON-HIT (3), CHOICE-GRANT (2).

## 5. Питання до власника (з рекомендацією за замовчуванням)

1. `conjure-celestial`: замість вибору світла на кожну істоту — «союзник = Healing, ворог = Searing»? **Так** (вибір проти канону потрібен лише в екзотиці).
2. `phantom-steed`, `planar-ally`, `reincarnate` → `utility` FULL за прецедентом `water-walk`/`locate-object`? **Так.** `simulacrum` — **ні**, бо копія союзника в бою суттєва (SUMMON-COPY, M).
3. `conjure-animals`: Adv на Str save на кастері без перевірки «в 5 фт від зграї» (кастер і так рухає зграю за собою)? **Так.**
4. `goodberry`: ягоди розподіляються між цілями на касті (кожна ціль їсть свою BA)? **Так.**
5. Аури без рухомої зони (`holy-aura`, `globe`) — цілі визначаються на касті, як у наявних FULL-аурах? **Так** (рухома аура для бафів — окрема можливість групи B).
6. `remove-curse`: «прокляття» = явний список `spellIds` (bestow-curse, hex) + прокляття монстрів за `CURSE`-тегом згодом? **Так, список.**
7. Риси: закрити **night-spirit + grappler** (5×S), dimensional-travel лишити NONE (M)? **Так.**
