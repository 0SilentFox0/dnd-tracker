# Gap analysis: SRD spells A-L vs declarative spell/ability engine

Source: prod rows, names A..L (297 rows). 195 real spells + 102 monster/feature actions imported as level-0 "spells" (empty rules body, e.g. Acid Breath (Adult Black Dragon), Constrict (...)). All 297 have executionMode=native, including pure mark+note rows.

## Engine vocabulary used for judging

- Spell fields: `targeting` (self/ally/enemy/allyDead/allAlliesDead/area/template{circle,cube,cone,line,cross,emanation, zone{terrain difficult|obscured|blocksSight, onEnter/onTurnStart/onExit with save+effects(<=4)+pull}, filter{creatureTypes,tags,maxCr,movement}}/allAllies/allEnemies/everyone), `resolution` (auto/save{onSuccess half|none, orAbility}/attack), `spellEffects` = base ability effects + spell-only: chooseOne, inputDice, grantCast, hitRider, moveSelf, teleportSelf, createTerrain, anchoredZone, burst, moveSummon, summonInline, transform, grantSpell, phantom, interruptCast.
- Base effects: modifyStat (flat/formula only), damageBonus, flag (~35: resistance, thorns, saveAdvantage, conditionImmunity, passesWalls, spellImmunity...), dealDamage (byDistance, delayIfBeyond, killIfHpAtMost), heal, tempHp, dot, hot, berserk, charm (side swap), applyCondition (5e conditions are mechanical in systems/d20 registry; saveEnds, breakOnDamage, escapeDc), cleanse, mark/removeMark, push, summon, raiseDead, maxHpBoost, guard, grantAction, help, randomOf, restoreSpellSlot.
- `note` = display text only (listed in NO_TARGET_KINDS, no engine action). `mark` = tagged ActiveEffect (`mark:<id>`); it only matters if an ability condition `hasMark` or `damageBonus.perMark` reads it - none of the spell marks in this slice are read by anything, so mark+note rows are effectively DM-manual.
- Triggers (events) exist only on owner `abilities`: passive, battleStart, round/turn start/end, attack, hit, kill, lethalDamage, spellCast, moraleCheck, bonusAction, action. Spells cannot attach a trigger+effects ability to a target for a duration.
- Verdict rule: FULL = data covers the combat-relevant mechanics (non-combat riders like 'flammable objects ignite' ignored); PARTIAL = some mechanics only in description or approximated; NONE = essentially manual/text (mark+note, or wrong shape).

## 1. Totals

| Group | Rows | FULL | PARTIAL | NONE |
|---|---|---|---|---|
| All A-L | 297 | 98 (33%) | 136 (46%) | 63 (21%) |
| Real spells | 195 | 37 (19%) | 95 (49%) | 63 (32%) |
| Monster/feature actions | 102 | 61 (60%) | 41 (40%) | 0 |

The 102 monster/feature rows are mostly pure breath-weapon damage (FULL); their gaps are riders (HP max drain, size filters, cooldown, push, pull, immunity-after-save).

## 2. Missing capabilities (engine gaps), sorted by number of spells

| # | Capability key | Spells | Examples | What the engine would need |
|---|---|---|---|---|
| 1 | INFO_DETECTION | 16 | Augury; Commune; Commune with Nature; Contact Other Plane; Detect Evil and Good | New 'reveal/ask-DM' effect: spell logs a DM-answered prompt or reveals tokens/fog cells (sense radius). Needs an out-of-combat/utility effect model. |
| 2 | WORLD_OBJECTS | 13 | Arcane Lock; Continual Flame; Create Food and Water; Create or Destroy Water; Creation | Object/structure layer on the map (locks, doors, created items, light, food) with state; `createTerrain` covers only wall/difficult cells. |
| 3 | TARGET_SIZE_FILTER | 12 | Boulder Toss (Giant Ape); Conjure Infernal Chain (Chain Devil); Constrict (Behir); Constrict (Constrictor Snake); Constrict (Couatl) | targeting.filter lacks size (Large or smaller / Medium or smaller). |
| 4 | ACTION_COOLDOWN | 11 | Banish (Adult Gold Dragon); Banish (Ancient Gold Dragon); Cloud of Insects (Adult Black Dragon); Cloud of Insects (Ancient Black Dragon); Cold Gale (Adult Silver Dragon) | Monster 'cannot use again until start of its next turn'; spells have no limits/cooldown field (owner abilities do). |
| 5 | CHARM_NO_MECHANICS | 10 | Animal Friendship; Calm Emotions; Captain's Charm (Pirate Captain); Charm Monster; Charm Person | `charmed` condition has no markers/flags (cannot-attack-charmer, social advantage); `charm` effect = full side swap only (HOMM5 mind control). |
| 6 | FORCED_BEHAVIOR | 10 | Antipathy/Sympathy; Command; Compulsion; Confusion; Dissonant Whispers | Turn-start forced action/movement for target (flee, approach, drop, dance, random d10 table, move away as reaction). Only `push` (instant, from caster) and conditions exist. |
| 7 | DICE_BONUS_ROLL | 10 | Bane; Bestow Curse; Bless; Divine Favor; Enlarge/Reduce | Modifiers are flat only (modifyStat/damageBonus flat|formula, formula has no dice). Need rolled bonus (1d4/1d6) on attack, save, check and damage (avg stand-ins today). |
| 8 | NARRATIVE_UTILITY | 9 | Alarm; Animal Messenger; Awaken; Clone; Comprehend Languages | Out-of-combat utility model: effect kind 'utility' with a DM-resolved text + optional timer; today only `note` (log text, no engine action). |
| 9 | TRAVEL_PLANAR | 6 | Astral Projection; Demiplane; Divine Word; Etherealness; Forbiddance | Planar/ethereal state: participant leaves map/plane and returns (or acts in a parallel layer). |
| 10 | ESCAPE_DC_CUSTOM | 6 | Constrict (Behir); Constrict (Constrictor Snake); Constrict (Couatl); Constrict (Giant Constrictor Snake); Constrict (Marilith) | applyCondition.escapeDc is literal true (caster spell DC); no fixed/custom escape DC. |
| 11 | GRANT_MOVEMENT_MODE | 5 | Alter Self; Fly; Gaseous Form; Jump; Levitate | No effect granting fly/swim/climb/hover/jump/levitate (speed +30 stand-in); battleData.movement.fly exists but is not settable by a spell. |
| 12 | ILLUSION_DISGUISE | 5 | Alter Self; Arcanist's Magic Aura; Disguise Self; Hallucinatory Terrain; Illusory Script | Appearance/aura/illusion state on target (flag + display override); no combat effect, DM-adjudicated. |
| 13 | OBJECT_TARGETING | 5 | Animate Dead; Animate Objects; Blight; Create Undead; Disintegrate | Inanimate objects/plants/corpses/bones as targets and animatable entities (Animate Objects, Animate Dead, Blight on plants, Disintegrate objects). |
| 14 | SUMMON_FORM_CHOICE | 5 | Animate Dead; Animate Objects; Conjure Animals; Conjure Elemental; Giant Insect | chooseOne options must be base effects: cannot choose between summonInline variants (Skeleton/Zombie, spider/centipede/wasp, animal form). |
| 15 | HP_MAX_REDUCTION | 5 | Bite (Vampire Spawn); Bite (Vampire); Draining Kiss (Succubus); Harm; Life Drain (Wight) | Negative maxHpBoost (reduce max HP by dealt damage, restored by Greater Restoration); maxHpBoost amount is non-negative. |
| 16 | TIMED_TRIGGERED_ABILITY | 5 | Blink; Conjure Minor Elementals; Death Ward; Dispel Evil and Good; Holy Aura | A spell cannot attach a duration-bound ability {trigger, conditions, effects} to a target (death ward on lethalDamage, end-of-turn roll, aura retaliation, turn-start heal). Triggers exist only on owner abilities; spells have fixed flags (thorns, counterAttack, castSpellOnHit). |
| 17 | MOVING_ZONE | 5 | Cloudkill; Conjure Animals; Create Whirlwind (Djinni); Gust of Wind; Incendiary Cloud | Zone/aura that relocates each turn or on command (Cloudkill 10 ft/turn, Incendiary Cloud, whirlwind, wind line); zones are fixed at cast, only summon objects move via moveSummon. |
| 18 | REPEAT_SAVE_ON_DAMAGE | 5 | Dominate Beast; Dominate Mind (Aboleth); Dominate Monster; Dominate Person; Hideous Laughter | Repeat save trigger when target takes damage (saveEnds is end-of-turn only; breakOnDamage ends unconditionally). |
| 19 | PLACED_TRAP_TRIGGER | 4 | Alarm; Faithful Hound; Glyph of Warding; Guards and Wards | Persistent hidden location trigger (zone with onEnter, no 600-round cap, hidden, consumed on fire) + stored payload spell. |
| 20 | MOVEMENT_BARRIER | 4 | Antilife Shell; Forbiddance; Forcecage; Hallow | Barrier preventing creatures from entering/passing (Antilife Shell around caster, Forbiddance, Forcecage walls); only static createTerrain wall. |
| 21 | TEMP_REMOVE_FROM_MAP | 4 | Banish (Adult Gold Dragon); Banish (Ancient Gold Dragon); Banishment; Imprisonment | Effect that removes target from map (untargetable, no turn) and re-places on expiry; today stand-in conditions (incapacitated/restrained). |
| 22 | TARGET_CONDITION_FILTER | 4 | Bite (Vampire Spawn); Bite (Vampire); Consume Memories (Aboleth); Draining Kiss (Succubus) | targeting.filter has no condition requirement (willing, grappled, charmed by caster, restrained). |
| 23 | LIGHT_LEVELS | 4 | Continual Flame; Dancing Lights; Daylight; Light | No illumination model for spells (bright/dim/darkness zones, light source objects); only terrain.obscured. |
| 24 | TERRAIN_WEATHER_CONTROL | 4 | Control Water; Control Weather; Earthquake; Hallow | Spell cannot change map weather or terrain (water level, fissures, hallowed ground); weather/terrain exist only as DM map tools. |
| 25 | FEAR_INCOMPLETE | 4 | Dreadful Glare (Mummy); Fear; Horrific Visage (Ghost); Horror Nimbus (Nalfeshnee) | `frightened` only gives checkDisadvantage; missing attack disadvantage while source visible and no moving closer / forced Dash away. |
| 26 | CONCENTRATION_INTERACTION | 3 | Cloud of Insects (Adult Black Dragon); Cloud of Insects (Ancient Black Dragon); Earthquake | No effect to break target concentration or modify concentration saves only (saveDisadvantage by ability hits all saves). |
| 27 | IMMUNITY_AFTER_SAVE | 3 | Dreadful Glare (Mummy); Horrific Visage (Ghost); Horror Nimbus (Nalfeshnee) | Immunity to this source for 24h after successful save. |
| 28 | CLEANSE_FILTER | 3 | Greater Restoration; Heal; Lesser Restoration | cleanse cannot choose specific conditions/ability drain; ability-score drain not tracked. |
| 29 | SHAPECHANGE_STATSWAP | 2 | Alter Self; Animal Shapes | `transform` works only for a campaign unit/creatureType pick; no option-menu body modification (Alter Self) or multi-target different forms. |
| 30 | REMOTE_SENSOR | 2 | Arcane Eye; Clairvoyance | Sensor token granting vision/hearing from another cell (fog-of-war source owned by caster). |
| 31 | PHASE_OUT | 2 | Blink; Etherealness | Untargetable/ethereal state (Blink, Etherealness) with chance-based entry; passesWalls flag is only partial. |
| 32 | FORCED_MOVE_PULL_THROW | 2 | Conjure Infernal Chain (Chain Devil); Create Whirlwind (Djinni) | Forced movement beyond push-from-caster: pull toward caster, throw to chosen cell, carry with mover. |
| 33 | REPEAT_SAVE_COUNTER | 2 | Contagion; Flesh to Stone | saveEnds ends on first success; need N successes / N failures tally with outcome on third fail (petrified, etc.). |
| 34 | TARGET_FILTER_EXCLUDE | 2 | Disrupt Life (Lich); Horrific Visage (Ghost) | targeting.filter is include-only (creatureTypes); need exclude list (non-Undead) and LoS-to-caster requirement. |
| 35 | ENGULF_CARRY | 2 | Engulf (Gelatinous Cube); Engulf (Shambling Mound) | Engulfed/swallowed state: target moves with engulfer, recurring damage, escape by action. |
| 36 | CONDITION_END_BY_OBJECT_OR_ACTION | 2 | Entangling Rope (Erinyes); Infernal Tail (Horned Devil) | Condition ends when an object is destroyed / by action to stanch / on DM release; only saveEnds/duration/breakOnDamage. |
| 37 | RESTRICTED_EXTRA_ACTION | 2 | Expeditious Retreat; Haste | grantAction cannot restrict the extra action to Attack(1)/Dash/Disengage/Hide/Utilize, nor 'bonus-action Dash'. |
| 38 | ON_KILL_SUMMON | 2 | Finger of Death; Life Drain (Wight) | Spell-level on-kill hook creating a controlled undead (Finger of Death, Life Drain); raiseDead only for allied dead. |
| 39 | MULTI_DAMAGE_UPCAST | 2 | Flame Strike; Ice Storm | Second damage type of a spell does not get its own upcast scaling (spellRoll = primary dice only). |
| 40 | ATTACK_HALF_ON_MISS | 1 | Acid Arrow | resolution.attack has no miss-damage rule (half on miss) nor delayed second damage hook besides dot. |
| 41 | NATURAL_WEAPON_GRANT | 1 | Alter Self | Effect granting a temporary attack (natural weapons). |
| 42 | SUPPRESS_ONGOING_MAGIC | 1 | Antimagic Field | Suppress ongoing spells/magic items inside an area/aura. |
| 43 | AURA_ON_TARGET_BY_CREATURE_TYPE | 1 | Antipathy/Sympathy | Aura on an object/creature that triggers saves for a chosen creature type approaching. |
| 44 | SUMMON_MULTI_MODE | 1 | Arcane Hand | Summon with several selectable actions per turn (Arcane Hand fist/force/grasp/interpose); summonInline allows max 2 attacks, no push/grapple actions. |
| 45 | DEATH_SAVE_ADVANTAGE | 1 | Beacon of Hope | No death-save advantage flag. |
| 46 | HEAL_MAXIMIZE | 1 | Beacon of Hope | No 'healing is maximised' modifier. |
| 47 | COVER_WALL | 1 | Blade Barrier | Shaped wall segments (ring/line) granting cover + damage on contact; createTerrain wall has no damage/cover semantics. |
| 48 | SAVE_MOD_BY_CREATURE_TYPE | 1 | Blight | Auto-fail/advantage on save by creature type. |
| 49 | CONDITION_DEAFENED_EMPTY | 1 | Cacophony (Swarm of Ravens) | deafened condition has no mechanical flags in the registry. |
| 50 | NO_HEALING_DEBUFF | 1 | Chill Touch | Flag 'cannot regain HP' for N rounds. |
| 51 | CONDITIONAL_CHAIN | 1 | Chromatic Orb | Chain/leap triggered by a dice outcome (Chromatic Orb) vs unconditional area.chain. |
| 52 | CHOICE_PER_TARGET | 1 | Conjure Celestial | Per-target choice at cast (Conjure Celestial heal vs damage); chooseOne is per cast. |
| 53 | CONDITION_DISTANCE | 1 | Conjure Minor Elementals | Ability conditions have no distance/emanation predicate (extra damage only vs targets within 15 ft). |
| 54 | SPELL_STORED_TRIGGER | 1 | Contingency | Store a spell with a trigger condition on a creature (Contingency, Glyph payload). |
| 55 | DELAYED_EFFECT | 1 | Delayed Blast Fireball | Delayed/accumulating area detonation at spell end (Delayed Blast Fireball); only dealDamage.delayIfBeyond pending hits exist. |
| 56 | TELEPORT_PASSENGER | 1 | Dimension Door | teleportSelf cannot carry a willing adjacent creature. |
| 57 | CONDITIONAL_DISADV_BY_ATTACKER_TYPE | 1 | Dispel Evil and Good | disadvantageForAttackers has no attacker creature-type filter. |
| 58 | DISPEL_BY_LEVEL | 1 | Dispel Magic | cleanse removes all buffs/conditions; no per-spell-level auto-end / ability check vs DC 10+level or target zones/effects individually. |
| 59 | TARGET_TYPE_DAMAGE_BONUS | 1 | Divine Smite | hitRider lacks per-target-type extra dice (Divine Smite +1d8 vs Fiend/Undead); ability conditions have targetCreatureType but spell hitRider does not. |
| 60 | HP_THRESHOLD_TABLE | 1 | Divine Word | Effect tiers keyed to current-HP thresholds (Divine Word); only killIfHpAtMost. |
| 61 | SIZE_CHANGE | 1 | Enlarge/Reduce | No size-category change (grid footprint, weapon damage dice). |
| 62 | PASSIVE_SKILL_PENALTY | 1 | Enthrall | Numeric penalty to skill/passive score (−10 Perception) vs advantage/disadvantage flags. |
| 63 | FALL_DAMAGE_MODEL | 1 | Feather Fall | No falling state to modify. |
| 64 | CUSTOM_CONDITION_VARIANT | 1 | Fetid Cloud (Dretch) | Modified standard condition (custom: conditions exist but must be defined per campaign). |
| 65 | PERSISTENT_COMPANION | 1 | Find Familiar | Companion that persists beyond battle/dismiss/resummon; summonInline is per battle. |
| 66 | MOUNT_RIDING | 1 | Find Steed | Mounted rider/steed link (Find Steed). |
| 67 | COMPOSITE_AREA_SHAPE | 1 | Fire Storm | Freeform composite area (ten 10-ft cubes); templates are single shapes. |
| 68 | CHECK_ROLL_FLOOR | 1 | Glibness | Minimum d20 result on checks (Glibness 15). |
| 69 | SPELL_LEVEL_FILTER | 1 | Globe of Invulnerability | spellImmunity cannot filter by spell level / area-of-effect exclusion. |
| 70 | CONSUMABLE_ITEMS_CREATED | 1 | Goodberry | Spell creating inventory items/consumables (Goodberry). |
| 71 | ABILITY_SCORE_DRAIN | 1 | Greater Restoration | Ability score reduction/restoration not modelled. |
| 72 | SPELL_END_TRIGGER | 1 | Haste | On-expiry effect (Haste lethargy: incapacitated+speed 0). |
| 73 | EQUIPMENT_TARGETING | 1 | Heat Metal | Target worn metal equipment (Heat Metal) with drop/disadvantage riders. |
| 74 | REACTION_TRIGGER_WINDOW | 1 | Hellish Rebuke | Reaction spells are castable on own reaction but window ('when damaged by creature', target=damager) is not enforced/auto-targeted; only attackAgainstMarked/damageToMarked auto-reactions exist. |
| 75 | CONDITION_END_BY_LOS | 1 | Horror Nimbus (Nalfeshnee) | Condition ends when target loses line of sight to source. |
| 76 | ENDS_ON_OWN_ACTION | 1 | Invisibility | Effect ends when bearer attacks/casts/deals damage (Invisibility); only breakOnDamage (damage taken). |

Engine-gap clusters (roll-up of the keys above):
- Out-of-combat/utility/info model: 54 distinct spells (INFO_DETECTION, NARRATIVE_UTILITY, WORLD_OBJECTS, ILLUSION_DISGUISE, REMOTE_SENSOR, LIGHT_LEVELS, TERRAIN_WEATHER_CONTROL, CONSUMABLE_ITEMS_CREATED, FALL_DAMAGE_MODEL, CHECK_ROLL_FLOOR, PERSISTENT_COMPANION)
- Planes/removal from map: 11 distinct spells (TRAVEL_PLANAR, TEMP_REMOVE_FROM_MAP, PHASE_OUT)
- Trigger-bearing spells (stored/attached triggers): 15 distinct spells (TIMED_TRIGGERED_ABILITY, PLACED_TRAP_TRIGGER, SPELL_STORED_TRIGGER, SPELL_END_TRIGGER, REACTION_TRIGGER_WINDOW, ON_KILL_SUMMON, DELAYED_EFFECT)
- Condition semantics / repeated saves: 32 distinct spells (CHARM_NO_MECHANICS, FEAR_INCOMPLETE, CONDITION_DEAFENED_EMPTY, REPEAT_SAVE_COUNTER, REPEAT_SAVE_ON_DAMAGE, IMMUNITY_AFTER_SAVE, ESCAPE_DC_CUSTOM, CONDITION_END_BY_OBJECT_OR_ACTION, CONDITION_END_BY_LOS, ENDS_ON_OWN_ACTION, CUSTOM_CONDITION_VARIANT)
- Forced movement/behavior: 14 distinct spells (FORCED_BEHAVIOR, FORCED_MOVE_PULL_THROW, ENGULF_CARRY)
- Dice-valued modifiers / HP max: 20 distinct spells (DICE_BONUS_ROLL, HP_MAX_REDUCTION, NO_HEALING_DEBUFF, MULTI_DAMAGE_UPCAST, TARGET_TYPE_DAMAGE_BONUS, HEAL_MAXIMIZE, DEATH_SAVE_ADVANTAGE)
- Targeting filters: 24 distinct spells (TARGET_SIZE_FILTER, TARGET_FILTER_EXCLUDE, TARGET_CONDITION_FILTER, OBJECT_TARGETING, EQUIPMENT_TARGETING)
- Persistent/moving areas, walls, barriers: 12 distinct spells (MOVING_ZONE, COVER_WALL, MOVEMENT_BARRIER, SUPPRESS_ONGOING_MAGIC, COMPOSITE_AREA_SHAPE)
- Summon/transform limits: 14 distinct spells (SUMMON_FORM_CHOICE, SUMMON_MULTI_MODE, SHAPECHANGE_STATSWAP, NATURAL_WEAPON_GRANT, SIZE_CHANGE, MOUNT_RIDING, GRANT_MOVEMENT_MODE)

## 3. Data bugs (engine CAN express, data is wrong/incomplete)

81 rows carry a data note; the first block is clearly fixable now without engine work.

| Spell | Issue / how to fix with existing engine |
|---|---|
| Acid Arrow | delayed 2d4 end-of-next-turn missing: add dot (2d4 acid, 1 round) |
| Animal Friendship | no Beast filter (targeting.filter.creatureTypes) |
| Animal Shapes | engine has transform{pick:{creatureType:beast}} + maxCr filter; data is mark+note |
| Antipathy/Sympathy | data = single-target frightened; wrong shape |
| Arcane Hand | Clenched Fist 5d8 in rules text, data 4d8; no upcast (2d6/level) on attack |
| Arcane Sword | later-turn bonus-action move+attack: add grantCast (engine supports) |
| Aura of Life | ally-at-0-HP regain 1 HP at turn start: add anchoredZone onTurnStart heal{revive} |
| Barkskin | AC 'at least 17' modelled as +3: use modifyStat armor atLeast:17 |
| Befuddlement | missing 'can't cast spells / Magic action': add applyCondition disable_spell_casting |
| Bestow Curse | data deals 1d8 on cast (wrong: 1d8 is extra on later hits); 4 curse options need chooseOne |
| Bite (Vampire Spawn) | second damage 3d6/3d8 necrotic missing; lifesteal heal percentOf eventDamage possible |
| Bite (Vampire) | second damage 3d6/3d8 necrotic missing; lifesteal heal percentOf eventDamage possible |
| Black Tentacles | modelled as single-target dmg; engine can: template zone (difficult) + onEnter/onTurnStart save->dmg+restrained |
| Blade Barrier | modelled as single-target dmg; engine can: line template zone onEnter/onTurnStart save dmg |
| Blindness/Deafness | only blinded; add chooseOne blinded|deafened |
| Cacophony (Swarm of Ravens) | deafened has no flags: add disadvantage + checkDisadvantage |
| Calm Emotions | no_damage_dealt used as stand-in; real: chooseOne conditionImmunity(charmed,frightened)|suppress |
| Charm Person | no Humanoid filter |
| Cold Gale (Adult Silver Dragon) | push 30 ft missing (engine push supports 30) |
| Cold Gale (Ancient Silver Dragon) | push 30 ft missing (engine push supports 30) |
| Command | 5 options (approach/drop/flee/grovel/halt): only prone modelled |
| Confusion | berserk 0% stand-in; add no_bonus_action/no_reaction markers |
| Conjure Animals | modelled as single-target dmg; engine can: summonInline hp:null + aura |
| Conjure Celestial | 6d12 base is the radiant damage but heal is 4d12: data mixes (dice 6d12 vs heal); searing-light damage missing |
| Conjure Elemental | modelled as save->restrained; engine can: summonInline hp:null + aura save dmg+restrained |
| Conjure Fey | no spirit summon; engine can: summonInline + grantCast teleport |
| Conjure Minor Elementals | data uses stale 2014 summon of 2 elementals; 2024 text = +2d8 on hits within 15 ft emanation |
| Conjure Woodland Beings | modelled as one-off emanation dmg; engine can: anchoredZone on caster (radius 10, onEnter/onTurnStart save force 5d8) |
| Constrict (Behir) | grapple+restrained combo / second damage type not fully modelled |
| Constrict (Constrictor Snake) | grapple+restrained combo / second damage type not fully modelled |
| Constrict (Couatl) | grapple+restrained combo / second damage type not fully modelled |
| Constrict (Giant Constrictor Snake) | grapple+restrained combo / second damage type not fully modelled |
| Constrict (Marilith) | grapple+restrained combo / second damage type not fully modelled |
| Constrict (Salamander) | grapple+restrained combo / second damage type not fully modelled |
| Contact Other Plane | 6d6 self-damage on failed Int save not wired (dealDamage target:self possible) |
| Contagion | poisoned + chosen-ability save disadvantage missing; damage applied on cast |
| Control Weather | battle weather exists but spell cannot set it |
| Create Whirlwind (Djinni) | recurring 6d6 thunder at turn start missing |
| Divine Word | only deafened; killIfHpAtMost covers the <=20 tier |
| Dominate Beast | charm effect (control) exists, data uses applyCondition charmed (no control) |
| Dominate Mind (Aboleth) | should use charm effect (control) |
| Dominate Monster | charm effect (control) exists, data uses applyCondition charmed (no control) |
| Dominate Person | charm effect (control) exists, data uses applyCondition charmed (no control) |
| Dragon's Breath | damage-type choice missing: wrap grantCast in chooseOne (or per-type grants); upcast missing |
| Dream | 3d6 nightmare damage variant modelled, not the main effect |
| Earthquake | data = direct 12d6 on cast (wrong); real = zone onTurnStart save->prone, break concentration, structure damage |
| Engulf (Gelatinous Cube) | recurring damage + blinded/restrained missing (dot linkedToCondition possible) |
| Engulf (Shambling Mound) | recurring damage + blinded/restrained missing (dot linkedToCondition possible) |
| Enhance Ability | advantage on ALL checks (too strong); chooseOne per ability needed |
| Enlarge/Reduce | Reduce option missing; chooseOne |
| Ensnaring Strike | modelled as immediate save->dmg; engine can: hitRider{save:onFail restrained} + dot linkedToCondition |
| Entangle | difficult-terrain zone missing: add targeting.zone{terrain:[difficult]}; escape check escapeDc |
| Expeditious Retreat | Dash as bonus action modelled as +30 speed |
| Eyebite | 3 modes (asleep/panicked/sickened) + retarget each turn: chooseOne + grantCast |
| Faithful Hound | modelled as one-off 4d8 force; engine can: summonInline hp:null + aura onEnter |
| Fetid Cloud (Dretch) | modified poisoned (action OR bonus, no reactions): no_reaction/custom condition possible |
| Fire Shield | retaliation 2d8 missing: add flag thorns (fixed int, avg 9) inside each chooseOne option |
| Flame Blade | sustained attack via bonus/magic action: add grantCast |
| Flame Strike | radiant 5d6 half missing (second dealDamage amount '5d6' radiant) |
| Flesh to Stone | petrified condition exists in registry but never applied after 3 fails |
| Fly | speed +30 stand-in |
| Forcecage | engine could build box with createTerrain wall; data applies conditions to contents |
| Freedom of Movement | missing flag ignoreDifficultTerrain, paralyzed immunity, swim |
| Freezing Burst (Adult White Dragon) | speed 0 until next turn missing: modifyStat speed percent:-100 |
| Freezing Burst (Ancient White Dragon) | speed 0 until next turn missing: modifyStat speed percent:-100 |
| Gaseous Form | add disable_melee/ranged/spell_casting markers |
| Geas | data = 5d10 psychic on cast (wrong: dmg only when disobeying) |
| Globe of Invulnerability | spellImmunity has spellIds only, no level cap; area (emanation) not modelled |
| Goodberry | data heals 1 HP immediately to area targets (wrong) |
| Grease | modelled as single-target prone; engine can: template zone (difficult) + onEnter save->prone |
| Guidance | advantage on ALL checks stand-in (too strong) |
| Gust of Wind | modelled as single push; engine can: line zone onTurnStart push{from:caster} |
| Haste | speed x2 missing: modifyStat speed percent:100 |
| Heal | missing cleanse of blinded/deafened/poisoned |
| Hex | extra 1d6 necrotic missing (damageBonus perMark takes flat only); chosen-ability disadvantage modelled as ALL checks; mark never read |
| Hold Person | no Humanoid filter |
| Hunter's Mark | mark never read; extra 1d6 force missing (damageBonus perMark with flat avg possible) |
| Ice Storm | cold 4d6 half missing; difficult-terrain zone missing |
| Infernal Tail (Horned Devil) | infernal wound DoT missing (dot 3d6 possible) |
| Irresistible Dance | missing disadvantage Dex saves/attacks, advantage vs target |
| Luring Song (Harpy) | saveEnds + incapacitated missing |

Systemic data findings:
- 40 spell rows use `mark` without any reader (markId never consumed by a `hasMark` condition or `damageBonus.perMark`): Hex and Hunter's Mark deal no extra damage; the other marks are pure labels.
- Dominate Person/Beast/Monster use `applyCondition charmed`, which has no mechanical effect; the `charm` effect (control) is the engine primitive.
- Several 'zone' spells (Black Tentacles, Blade Barrier, Grease, Entangle, Conjure Woodland Beings/Animals/Elemental, Faithful Hound, Gust of Wind, Earthquake) are stored as single-target one-shots although `targeting.zone` / `anchoredZone` / `summonInline.aura` can express them.
- Second damage types are dropped (Flame Strike radiant, Ice Storm cold, vampire/salamander bites) because dealDamage upcast only scales the primary `spellRoll`.
- `Breath Weapon (<type>, Cone|Line)` class-feature rows have dice 1d10 placeholder and `target: eventTarget` on dealDamage; description says DC and dice scale by level/CON - check they are rescaled by the feature, not by the spell.
- Duration approximation: 8h/24h effects are capped as rounds (e.g. Aid, Heroes' Feast) fine; 10-minute-or-longer spells share the 600-round zone ceiling.

## 4. Per-spell verdicts (name - verdict - capability keys)

- Acid Arrow (L2) - PARTIAL - ATTACK_HALF_ON_MISS [data]
- [mon] Acid Breath (Adult Black Dragon) - FULL
- [mon] Acid Breath (Adult Copper Dragon) - FULL
- [mon] Acid Breath (Ancient Black Dragon) - FULL
- [mon] Acid Breath (Ancient Copper Dragon) - FULL
- [mon] Acid Breath (Black Dragon Wyrmling) - FULL
- [mon] Acid Breath (Copper Dragon Wyrmling) - FULL
- [mon] Acid Breath (Young Black Dragon) - FULL
- [mon] Acid Breath (Young Copper Dragon) - FULL
- Acid Splash - FULL
- [mon] Acid Spray (Ankheg) - FULL
- Aid (L2) - FULL
- Alarm (L1) - NONE - PLACED_TRAP_TRIGGER, NARRATIVE_UTILITY
- Alter Self (L2) - NONE - SHAPECHANGE_STATSWAP, GRANT_MOVEMENT_MODE, ILLUSION_DISGUISE, NATURAL_WEAPON_GRANT
- Animal Friendship (L1) - PARTIAL - CHARM_NO_MECHANICS [data]
- Animal Messenger (L2) - NONE - NARRATIVE_UTILITY
- Animal Shapes (L8) - NONE - SHAPECHANGE_STATSWAP [data]
- Animate Dead (L3) - PARTIAL - OBJECT_TARGETING, SUMMON_FORM_CHOICE
- Animate Objects (L5) - PARTIAL - OBJECT_TARGETING, SUMMON_FORM_CHOICE
- Antilife Shell (L5) - NONE - MOVEMENT_BARRIER
- Antimagic Field (L8) - PARTIAL - SUPPRESS_ONGOING_MAGIC
- Antipathy/Sympathy (L8) - NONE - FORCED_BEHAVIOR, AURA_ON_TARGET_BY_CREATURE_TYPE [data]
- Arcane Eye (L4) - NONE - REMOTE_SENSOR
- Arcane Hand (L5) - PARTIAL - SUMMON_MULTI_MODE [data]
- Arcane Lock (L2) - NONE - WORLD_OBJECTS
- Arcane Sword (L7) - PARTIAL [data]
- Arcanist's Magic Aura (L2) - NONE - ILLUSION_DISGUISE
- Armor of Agathys (L1) - FULL
- Astral Projection (L9) - NONE - TRAVEL_PLANAR
- Augury (L2) - NONE - INFO_DETECTION
- Aura of Life (L4) - PARTIAL [data]
- Awaken (L5) - NONE - NARRATIVE_UTILITY
- [mon] Baleful Command (Rakshasa) - FULL
- Bane (L1) - PARTIAL - DICE_BONUS_ROLL
- [mon] Banish (Adult Gold Dragon) - PARTIAL - TEMP_REMOVE_FROM_MAP, ACTION_COOLDOWN
- [mon] Banish (Ancient Gold Dragon) - PARTIAL - TEMP_REMOVE_FROM_MAP, ACTION_COOLDOWN
- Banishment (L4) - PARTIAL - TEMP_REMOVE_FROM_MAP
- Barkskin (L2) - PARTIAL [data]
- Beacon of Hope (L3) - PARTIAL - DEATH_SAVE_ADVANTAGE, HEAL_MAXIMIZE
- Befuddlement (L8) - PARTIAL [data]
- Bestow Curse (L3) - PARTIAL - DICE_BONUS_ROLL [data]
- [mon] Bite (Vampire Spawn) - PARTIAL - HP_MAX_REDUCTION, TARGET_CONDITION_FILTER [data]
- [mon] Bite (Vampire) - PARTIAL - HP_MAX_REDUCTION, TARGET_CONDITION_FILTER [data]
- Black Tentacles (L4) - PARTIAL [data]
- Blade Barrier (L6) - PARTIAL - COVER_WALL [data]
- Bless (L1) - PARTIAL - DICE_BONUS_ROLL
- Blight (L4) - PARTIAL - SAVE_MOD_BY_CREATURE_TYPE, OBJECT_TARGETING
- [mon] Blinding Breath (Dust Mephit) - FULL
- [mon] Blinding Gaze (Solar) - FULL
- [mon] Blinding Spittle (Gibbering Mouther) - FULL
- Blindness/Deafness (L2) - PARTIAL [data]
- Blink (L3) - PARTIAL - PHASE_OUT, TIMED_TRIGGERED_ABILITY
- Blur (L2) - FULL
- [mon] Boulder Toss (Giant Ape) - PARTIAL - TARGET_SIZE_FILTER
- [mon] Breath Weapon (Acid, Cone) - FULL
- [mon] Breath Weapon (Acid, Line) - FULL
- [mon] Breath Weapon (Cold, Cone) - FULL
- [mon] Breath Weapon (Cold, Line) - FULL
- [mon] Breath Weapon (Fire, Cone) - FULL
- [mon] Breath Weapon (Fire, Line) - FULL
- [mon] Breath Weapon (Lightning, Cone) - FULL
- [mon] Breath Weapon (Lightning, Line) - FULL
- [mon] Breath Weapon (Poison, Cone) - FULL
- [mon] Breath Weapon (Poison, Line) - FULL
- Burning Hands (L1) - FULL
- [mon] Cacophony (Swarm of Ravens) - PARTIAL - CONDITION_DEAFENED_EMPTY [data]
- Call Lightning (L3) - FULL
- Calm Emotions (L2) - PARTIAL - CHARM_NO_MECHANICS [data]
- [mon] Captain's Charm (Pirate Captain) - PARTIAL - CHARM_NO_MECHANICS
- Chain Lightning (L6) - FULL
- Charm Monster (L4) - PARTIAL - CHARM_NO_MECHANICS
- Charm Person (L1) - PARTIAL - CHARM_NO_MECHANICS [data]
- Chill Touch - PARTIAL - NO_HEALING_DEBUFF
- Chromatic Orb (L1) - PARTIAL - CONDITIONAL_CHAIN
- Circle of Death (L6) - FULL
- Clairvoyance (L3) - NONE - REMOTE_SENSOR
- Clone (L8) - NONE - NARRATIVE_UTILITY
- [mon] Cloud of Insects (Adult Black Dragon) - PARTIAL - CONCENTRATION_INTERACTION, ACTION_COOLDOWN
- [mon] Cloud of Insects (Ancient Black Dragon) - PARTIAL - CONCENTRATION_INTERACTION, ACTION_COOLDOWN
- Cloudkill (L5) - PARTIAL - MOVING_ZONE
- [mon] Cold Breath (Adult Silver Dragon) - FULL
- [mon] Cold Breath (Adult White Dragon) - FULL
- [mon] Cold Breath (Ancient Silver Dragon) - FULL
- [mon] Cold Breath (Ancient White Dragon) - FULL
- [mon] Cold Breath (Silver Dragon Wyrmling) - FULL
- [mon] Cold Breath (White Dragon Wyrmling) - FULL
- [mon] Cold Breath (Winter Wolf) - FULL
- [mon] Cold Breath (Young Silver Dragon) - FULL
- [mon] Cold Breath (Young White Dragon) - FULL
- [mon] Cold Gale (Adult Silver Dragon) - PARTIAL - ACTION_COOLDOWN [data]
- [mon] Cold Gale (Ancient Silver Dragon) - PARTIAL - ACTION_COOLDOWN [data]
- Color Spray (L1) - FULL
- Command (L1) - PARTIAL - FORCED_BEHAVIOR [data]
- Commune (L5) - NONE - INFO_DETECTION
- Commune with Nature (L5) - NONE - INFO_DETECTION
- Comprehend Languages (L1) - NONE - NARRATIVE_UTILITY
- Compulsion (L4) - PARTIAL - FORCED_BEHAVIOR, CHARM_NO_MECHANICS
- Cone of Cold (L5) - FULL
- Confusion (L4) - PARTIAL - FORCED_BEHAVIOR [data]
- Conjure Animals (L3) - PARTIAL - MOVING_ZONE, SUMMON_FORM_CHOICE [data]
- Conjure Celestial (L7) - PARTIAL - CHOICE_PER_TARGET [data]
- Conjure Elemental (L5) - PARTIAL - SUMMON_FORM_CHOICE [data]
- Conjure Fey (L6) - PARTIAL [data]
- [mon] Conjure Infernal Chain (Chain Devil) - PARTIAL - FORCED_MOVE_PULL_THROW, TARGET_SIZE_FILTER
- Conjure Minor Elementals (L4) - PARTIAL - TIMED_TRIGGERED_ABILITY, CONDITION_DISTANCE [data]
- Conjure Woodland Beings (L4) - PARTIAL [data]
- [mon] Constrict (Behir) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Constrict (Constrictor Snake) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Constrict (Couatl) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Constrict (Giant Constrictor Snake) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Constrict (Marilith) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Constrict (Salamander) - PARTIAL - TARGET_SIZE_FILTER, ESCAPE_DC_CUSTOM [data]
- [mon] Consume Memories (Aboleth) - PARTIAL - TARGET_CONDITION_FILTER, NARRATIVE_UTILITY
- Contact Other Plane (L5) - NONE - INFO_DETECTION [data]
- Contagion (L5) - PARTIAL - REPEAT_SAVE_COUNTER [data]
- Contingency (L6) - NONE - SPELL_STORED_TRIGGER
- Continual Flame (L2) - NONE - WORLD_OBJECTS, LIGHT_LEVELS
- Control Water (L4) - NONE - TERRAIN_WEATHER_CONTROL
- Control Weather (L8) - NONE - TERRAIN_WEATHER_CONTROL [data]
- [mon] Corrupting Touch (Lamia) - PARTIAL - CHARM_NO_MECHANICS
- Counterspell (L3) - FULL
- Create Food and Water (L3) - NONE - WORLD_OBJECTS
- Create or Destroy Water (L1) - NONE - WORLD_OBJECTS
- Create Undead (L6) - PARTIAL - OBJECT_TARGETING
- [mon] Create Whirlwind (Djinni) - PARTIAL - MOVING_ZONE, FORCED_MOVE_PULL_THROW [data]
- Creation (L5) - NONE - WORLD_OBJECTS
- Cure Wounds (L1) - FULL
- Dancing Lights - NONE - LIGHT_LEVELS, WORLD_OBJECTS
- Darkness (L2) - FULL
- Darkvision (L2) - FULL
- Daylight (L3) - NONE - LIGHT_LEVELS
- [mon] Deadly Leap (Bulette) - PARTIAL - TARGET_SIZE_FILTER
- Death Ward (L4) - NONE - TIMED_TRIGGERED_ABILITY
- Delayed Blast Fireball (L7) - PARTIAL - DELAYED_EFFECT
- Demiplane (L8) - NONE - TRAVEL_PLANAR
- Detect Evil and Good (L1) - NONE - INFO_DETECTION
- Detect Magic (L1) - NONE - INFO_DETECTION
- Detect Poison and Disease (L1) - NONE - INFO_DETECTION
- Detect Thoughts (L2) - NONE - INFO_DETECTION
- Dimension Door (L4) - PARTIAL - TELEPORT_PASSENGER
- Disguise Self (L1) - NONE - ILLUSION_DISGUISE
- Disintegrate (L6) - PARTIAL - OBJECT_TARGETING
- Dispel Evil and Good (L5) - PARTIAL - CONDITIONAL_DISADV_BY_ATTACKER_TYPE, TIMED_TRIGGERED_ABILITY
- Dispel Magic (L3) - PARTIAL - DISPEL_BY_LEVEL
- [mon] Disrupt Life (Lich) - PARTIAL - TARGET_FILTER_EXCLUDE, ACTION_COOLDOWN
- Dissonant Whispers (L1) - PARTIAL - FORCED_BEHAVIOR
- Divination (L4) - NONE - INFO_DETECTION
- Divine Favor (L1) - PARTIAL - DICE_BONUS_ROLL
- Divine Smite (L1) - PARTIAL - TARGET_TYPE_DAMAGE_BONUS
- Divine Word (L7) - PARTIAL - HP_THRESHOLD_TABLE, TRAVEL_PLANAR [data]
- Dominate Beast (L4) - PARTIAL - REPEAT_SAVE_ON_DAMAGE [data]
- [mon] Dominate Mind (Aboleth) - PARTIAL - REPEAT_SAVE_ON_DAMAGE [data]
- Dominate Monster (L8) - PARTIAL - REPEAT_SAVE_ON_DAMAGE [data]
- Dominate Person (L5) - PARTIAL - REPEAT_SAVE_ON_DAMAGE [data]
- Dragon's Breath (L2) - PARTIAL [data]
- [mon] Draining Kiss (Succubus) - PARTIAL - HP_MAX_REDUCTION, TARGET_CONDITION_FILTER
- [mon] Dreadful Glare (Mummy Lord) - FULL
- [mon] Dreadful Glare (Mummy) - PARTIAL - IMMUNITY_AFTER_SAVE, FEAR_INCOMPLETE
- Dream (L5) - NONE - NARRATIVE_UTILITY [data]
- Druidcraft - NONE - WORLD_OBJECTS
- Earthquake (L8) - PARTIAL - TERRAIN_WEATHER_CONTROL, CONCENTRATION_INTERACTION [data]
- Eldritch Blast - FULL
- Elementalism - NONE - WORLD_OBJECTS
- [mon] Engulf (Gelatinous Cube) - PARTIAL - ENGULF_CARRY, TARGET_SIZE_FILTER [data]
- [mon] Engulf (Shambling Mound) - PARTIAL - ENGULF_CARRY, TARGET_SIZE_FILTER [data]
- Enhance Ability (L2) - PARTIAL [data]
- Enlarge/Reduce (L2) - PARTIAL - SIZE_CHANGE, DICE_BONUS_ROLL [data]
- Ensnaring Strike (L1) - PARTIAL [data]
- Entangle (L1) - PARTIAL [data]
- [mon] Entangling Rope (Erinyes) - PARTIAL - CONDITION_END_BY_OBJECT_OR_ACTION
- Enthrall (L2) - PARTIAL - PASSIVE_SKILL_PENALTY
- [mon] Enthralling Panache (Pirate) - PARTIAL - CHARM_NO_MECHANICS
- Etherealness (L7) - PARTIAL - PHASE_OUT, TRAVEL_PLANAR
- Expeditious Retreat (L1) - PARTIAL - RESTRICTED_EXTRA_ACTION [data]
- Eyebite (L6) - PARTIAL - FORCED_BEHAVIOR [data]
- Fabricate (L4) - NONE - WORLD_OBJECTS
- Faerie Fire (L1) - FULL
- Faithful Hound (L4) - PARTIAL - PLACED_TRAP_TRIGGER [data]
- False Life (L1) - FULL
- Fear (L3) - PARTIAL - FORCED_BEHAVIOR, FEAR_INCOMPLETE
- Feather Fall (L1) - NONE - FALL_DAMAGE_MODEL
- [mon] Fetid Cloud (Dretch) - PARTIAL - CUSTOM_CONDITION_VARIANT [data]
- Find Familiar (L1) - PARTIAL - PERSISTENT_COMPANION
- Find Steed (L2) - PARTIAL - MOUNT_RIDING
- Find the Path (L6) - NONE - INFO_DETECTION
- Find Traps (L2) - NONE - INFO_DETECTION
- Finger of Death (L7) - PARTIAL - ON_KILL_SUMMON
- Fire Bolt - FULL
- [mon] Fire Breath (Adult Brass Dragon) - FULL
- [mon] Fire Breath (Adult Gold Dragon) - FULL
- [mon] Fire Breath (Adult Red Dragon) - FULL
- [mon] Fire Breath (Ancient Brass Dragon) - FULL
- [mon] Fire Breath (Ancient Gold Dragon) - FULL
- [mon] Fire Breath (Ancient Red Dragon) - FULL
- [mon] Fire Breath (Brass Dragon Wyrmling) - FULL
- [mon] Fire Breath (Chimera) - FULL
- [mon] Fire Breath (Gold Dragon Wyrmling) - FULL
- [mon] Fire Breath (Hell Hound) - FULL
- [mon] Fire Breath (Magma Mephit) - FULL
- [mon] Fire Breath (Red Dragon Wyrmling) - FULL
- [mon] Fire Breath (Young Brass Dragon) - FULL
- [mon] Fire Breath (Young Gold Dragon) - FULL
- [mon] Fire Breath (Young Red Dragon) - FULL
- Fire Shield (L4) - PARTIAL [data]
- Fire Storm (L7) - PARTIAL - COMPOSITE_AREA_SHAPE
- Fireball (L3) - FULL
- Flame Blade (L2) - PARTIAL [data]
- Flame Strike (L5) - PARTIAL - MULTI_DAMAGE_UPCAST [data]
- Flaming Sphere (L2) - FULL
- Flesh to Stone (L6) - PARTIAL - REPEAT_SAVE_COUNTER [data]
- [mon] Fling (Kraken) - PARTIAL - TARGET_SIZE_FILTER
- Floating Disk (L1) - PARTIAL - WORLD_OBJECTS
- Fly (L3) - PARTIAL - GRANT_MOVEMENT_MODE [data]
- Fog Cloud (L1) - FULL
- Forbiddance (L6) - NONE - MOVEMENT_BARRIER, TRAVEL_PLANAR
- Forcecage (L7) - PARTIAL - MOVEMENT_BARRIER [data]
- Foresight (L9) - FULL
- Freedom of Movement (L4) - PARTIAL [data]
- [mon] Freezing Burst (Adult White Dragon) - PARTIAL - ACTION_COOLDOWN [data]
- [mon] Freezing Burst (Ancient White Dragon) - PARTIAL - ACTION_COOLDOWN [data]
- Freezing Sphere (L6) - FULL
- [mon] Frost Breath (Ice Mephit) - FULL
- Gaseous Form (L3) - PARTIAL - GRANT_MOVEMENT_MODE [data]
- Gate (L9) - NONE - TRAVEL_PLANAR
- Geas (L5) - NONE - FORCED_BEHAVIOR [data]
- Gentle Repose (L2) - NONE - NARRATIVE_UTILITY
- Giant Insect (L4) - PARTIAL - SUMMON_FORM_CHOICE
- [mon] Giggling Magic (Adult Copper Dragon) - PARTIAL - DICE_BONUS_ROLL, ACTION_COOLDOWN
- [mon] Giggling Magic (Ancient Copper Dragon) - PARTIAL - DICE_BONUS_ROLL, ACTION_COOLDOWN
- Glibness (L8) - NONE - CHECK_ROLL_FLOOR
- Globe of Invulnerability (L6) - PARTIAL - SPELL_LEVEL_FILTER [data]
- Glyph of Warding (L3) - NONE - PLACED_TRAP_TRIGGER
- Goodberry (L1) - NONE - CONSUMABLE_ITEMS_CREATED [data]
- Grease (L1) - PARTIAL [data]
- Greater Invisibility (L4) - FULL
- Greater Restoration (L5) - PARTIAL - CLEANSE_FILTER, ABILITY_SCORE_DRAIN
- Guardian of Faith (L4) - FULL
- Guards and Wards (L6) - NONE - PLACED_TRAP_TRIGGER, WORLD_OBJECTS
- Guidance - PARTIAL - DICE_BONUS_ROLL [data]
- Guiding Bolt (L1) - FULL
- Gust of Wind (L2) - PARTIAL - MOVING_ZONE [data]
- Hallow (L5) - NONE - TERRAIN_WEATHER_CONTROL, MOVEMENT_BARRIER
- Hallucinatory Terrain (L4) - NONE - ILLUSION_DISGUISE
- Harm (L6) - PARTIAL - HP_MAX_REDUCTION
- Haste (L3) - PARTIAL - RESTRICTED_EXTRA_ACTION, SPELL_END_TRIGGER [data]
- Heal (L6) - PARTIAL - CLEANSE_FILTER [data]
- Healing Word (L1) - FULL
- Heat Metal (L2) - PARTIAL - EQUIPMENT_TARGETING
- Hellish Rebuke (L1) - PARTIAL - REACTION_TRIGGER_WINDOW
- Heroes' Feast (L6) - FULL
- Heroism (L1) - FULL
- Hex (L1) - PARTIAL - DICE_BONUS_ROLL [data]
- Hideous Laughter (L1) - PARTIAL - REPEAT_SAVE_ON_DAMAGE
- Hold Monster (L5) - FULL
- Hold Person (L2) - FULL [data]
- Holy Aura (L8) - PARTIAL - TIMED_TRIGGERED_ABILITY
- [mon] Holy Burst (Planetar) - FULL
- [mon] Horrific Visage (Ghost) - PARTIAL - TARGET_FILTER_EXCLUDE, IMMUNITY_AFTER_SAVE, FEAR_INCOMPLETE
- [mon] Horror Nimbus (Nalfeshnee) - PARTIAL - IMMUNITY_AFTER_SAVE, FEAR_INCOMPLETE, CONDITION_END_BY_LOS
- Hunter's Mark (L1) - PARTIAL - DICE_BONUS_ROLL [data]
- Hypnotic Pattern (L3) - FULL
- Ice Knife (L1) - FULL
- Ice Storm (L4) - PARTIAL - MULTI_DAMAGE_UPCAST [data]
- Identify (L1) - NONE - INFO_DETECTION
- Illusory Script (L1) - NONE - ILLUSION_DISGUISE
- Imprisonment (L9) - PARTIAL - TEMP_REMOVE_FROM_MAP
- Incendiary Cloud (L8) - PARTIAL - MOVING_ZONE
- [mon] Infernal Tail (Horned Devil) - PARTIAL - CONDITION_END_BY_OBJECT_OR_ACTION [data]
- Inflict Wounds (L1) - FULL
- Insect Plague (L5) - FULL
- Instant Summons (L6) - NONE - NARRATIVE_UTILITY
- Invisibility (L2) - PARTIAL - ENDS_ON_OWN_ACTION
- Irresistible Dance (L6) - PARTIAL - FORCED_BEHAVIOR, CHARM_NO_MECHANICS [data]
- Jump (L1) - NONE - GRANT_MOVEMENT_MODE
- Knock (L2) - NONE - WORLD_OBJECTS
- Legend Lore (L5) - NONE - INFO_DETECTION
- Lesser Restoration (L2) - PARTIAL - CLEANSE_FILTER
- Levitate (L2) - NONE - GRANT_MOVEMENT_MODE
- [mon] Life Drain (Wight) - PARTIAL - HP_MAX_REDUCTION, ON_KILL_SUMMON
- Light - NONE - LIGHT_LEVELS, WORLD_OBJECTS
- Lightning Bolt (L3) - FULL
- [mon] Lightning Breath (Adult Blue Dragon) - FULL
- [mon] Lightning Breath (Adult Bronze Dragon) - FULL
- [mon] Lightning Breath (Ancient Blue Dragon) - FULL
- [mon] Lightning Breath (Ancient Bronze Dragon) - FULL
- [mon] Lightning Breath (Behir) - FULL
- [mon] Lightning Breath (Blue Dragon Wyrmling) - FULL
- [mon] Lightning Breath (Bronze Dragon Wyrmling) - FULL
- [mon] Lightning Breath (Young Blue Dragon) - FULL
- [mon] Lightning Breath (Young Bronze Dragon) - FULL
- [mon] Lightning Storm (Storm Giant) - FULL
- [mon] Lightning Strike (Kraken) - FULL
- Locate Animals or Plants (L2) - NONE - INFO_DETECTION
- Locate Creature (L4) - NONE - INFO_DETECTION
- Locate Object (L2) - NONE - INFO_DETECTION
- Longstrider (L1) - FULL
- [mon] Luring Song (Harpy) - PARTIAL - FORCED_BEHAVIOR, CHARM_NO_MECHANICS [data]
