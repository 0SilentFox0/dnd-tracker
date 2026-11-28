# Gap analysis: Grim (WFRP d100) spells + talents vs declarative ability/spell engine

Scope: `spells-grim.json` (252) and `feats-grim.json` (246), template `grim-d100`. Read-only research. Classification = reading each description against the engine vocabulary (code was read, not executed); "unverified" marks points I did not execute.

## 0. Engine vocabulary (what exists)

- **Ability** = `{trigger, conditions, effects, limits}`. Triggers: passive, battleStart, roundStart/End, turnStart/End, attack(before/after, attacker/target), hit, kill, lethalDamage, spellCast(before/after, caster/target, school/level), moraleCheck, bonusAction, action. No triggers for conditionGained, charged/struck reactions, testRolled, moved, downtime.
- **Conditions**: hpBelow/Above, attackKind, targetHasCondition, targetCreatureType, targetRace, weaponTrait, targetDead, hasMark, armorWorn, attackRollMode, allyAdjacent, notMoved, critical, not/all/any. No terrain/tag/stat-compare/facing.
- **Core effects**: modifyStat (armor, attackBonus, critThreshold, initiative, speed, maxHp, actionsPerTurn, savingThrow, min/maxTargets, spellSlots, d20 ability scores), damageBonus, flag (sense, advantage(attack), resistance, thorns, counterAttack, spellImmunity, castSpellOnHit...), note, grantAction, dealDamage, heal, tempHp, dot, hot, berserk, charm, applyCondition, spell-slot restore/drain, cleanse, mark/removeMark, guard, summon, raiseDead, maxHpBoost, help, push, copySpellBuffs, maneuver, randomOf. Timed effects use `duration.rounds` only (max = 1 day of rounds).
- **WFRP system effects** (`systems/wfrp/rules/ability-effects.ts`, passive only, not pickable): wfrpArmour, wfrpWard, wfrpSize, wfrpPsychology(fear/terror), wfrpPassion(frenzy/hatred/animosity + group), wfrpAttack(bite/claw/breath/weapon/ranged), wfrpTalent(ambidextrous, dualWielder, trickRider only), wfrpCreature(swarm, fly, painless, undead), wfrpRegenerate.
- **Spell definition**: `targeting` (self/ally/enemy/allyDead/area/template/allAllies/allEnemies/everyone, filters, chain, maxTargets), `resolution` (auto|save|attack), `spellEffects` (base effects + spell-only: chooseOne, inputDice, moveSummon, grantCast, hitRider, moveSelf, teleportSelf, createTerrain, anchoredZone, burst, summonInline, transform, grantSpell, phantom, interruptCast), `casting.magic {cn, kind, overcast, attribute{condition,levels}, missile, ignore(ap|tbAp), slBonus, scale}`.
- **WFRP casting runtime** (code, not data): cast test + SL, miscast/oops, channelling pool, overcast by direction (OVERCAST_COLUMNS), reactive Dispel, flat spell damage = `damageBonus + WPB(missile) + scale + SL(slBonus)`, soak by TB/AP with `ignore`, fire adds Ablaze, `undead` tag filter, `wfrpLoreAttribute` applies the attribute condition to each target.

### What `executionMode: manual` means

`SpellDefinitionSchema.executionMode: native|manual` (`lib/utils/spells/model/schema.ts`). In `castSpell` (`lib/utils/battle/spell/cast/index.ts:111`) a manual spell returns `success:false` with log reason `manualSpell` and does nothing: it is a descriptive spell the DM adjudicates by hand. `assertManualActivation` blocks switching to native unless cost, dice, targeting, resolution and spellEffects are all set explicitly. Why 183 are manual: decision 1A in `2026-11-20-wfrp5-generation-unblock-options.md` and the C4 manifest ("Narrative rows are allowed as `executionMode: manual`; durations are text in the description"; overcast `targets` was rejected by the validator); STATUS says mechanics ~85% done with an open list. Deliberate deferral, not a bug.

## 1. Totals

| | total | FULL | PARTIAL | NONE |
|---|---|---|---|---|
| Spells | 252 | 41 | 28 | 183 |
| Talents | 246 | 24 | 6 | 216 |

- Spells: 69 native (42 have `spellEffects` dealDamage/heal; 27 have empty `spellEffects` but work through `casting.magic.attribute` = one wfrp condition), 183 manual. Kinds: arcane 98, miracle 64, petty 29, blessing 22, chaos 17, witchcraft 11, hedge 11. All 252 are `resolution: auto`, `cost: action`. Data defect: 21 spells described "Self ..." carry `targeting.kind: enemy` (default); fix before enabling native.
- The "210 empty `spellEffects`" = 183 manual + 27 native-by-attribute. The 27 already work; only the 183 are real holes.
- PARTIAL spells (28) are native but the description lists riders the data lacks (extra conditions, lingering zone, armour-ignore variants, heal+cure, max-Wounds drain).
- Talents: 24 with `abilities` (21 passive modifyStat attackBonus/initiative/maxHp + 3 wfrpTalent flags); rank stacking works (`talentGroups` copies abilities per rank). 6 PARTIAL = number expressible, rider not. 216 NONE.

## 2. Missing capabilities (sorted by count; spells = rows incl. partial natives)

| key | spells | talents | gap | what to add | examples |
|---|---|---|---|---|---|
| DUR (cross-cutting) | 133 | - | Duration/range/targets/area are characteristic-bonus formulas in the book (WPB rounds, FB yards, IB...). `DurationSchema.rounds` is a fixed int and targeting `range` a fixed number, so seeds hold one fixed average. 133/252 descriptions use such formulas | `duration`/`range`/`maxTargets` accept `{formula}` (FlatSchema already has formula/scale) evaluated on caster characteristics at cast | Mantle Ward, Battle Fury, Cradle Relief |
| TM | 5 | 69 | No test-modifier effect: +-SL / Advantage / reroll / difficulty step on named skill, spec or characteristic tests. `sheet-test.ts` and `resolvePercentileTest` read no abilities; only conditions feed `selfTestMod` | New `testMod` effect {skill|spec|char|castTest, sl, advantage, reroll, stepDifficulty, until} collected by sheet, cast and opposed tests | Snapped Laces Hex, Second Chance Boon, Calm Mind; ~54 talents (Deep Scholar, Keen Sense, Fast Runner) |
| NC | 68 | 0 | No out-of-combat / utility model (narrative, exploration, social, crafting, divination; real-time durations minutes/hours/days) | `executionMode: utility` (or `resolution.kind: dm`) with typed duration {value, unit}, DM-adjudicated outcome logged to journal/world clock, timed `note` marker; battle engine ignores it | Age Mask, Clear Cup, Larder Keeping, Root Survey |
| T:MISC | - | 41 | TERRAIN ignore terrain-type move penalties (9); ATKPEN ignore called-shot/long-range/cover/cramped penalties, attack-mods registry has no ability source (8); ONCE per-session/encounter limits, no session scope (6); IMM fear immunity by creature group (6); CG reduce condition levels on gain, no `conditionGained` trigger (4); CASTMOD miscast -20 / roll twice / free cast / miracle damage (4); HEALMOD (2); CORR threshold (1); RES max Fortune (1) | One hook/effect each | Terrain Strider, Long Shot, Unafraid, Hard Head, Clean Incantation |
| T:NARR | - | 37 | DM-adjudicated perks ("DM grants an edge / waives / reveals"); nothing mechanical to model | Optional `note` effect so the perk shows on the sheet; no engine work | Court Manners, Weather Eye, Keen Ears |
| T:GATE | - | 27 | Talent unlocks a casting tradition/list (Lore Casting, Patron's Boon, Rite Keeper, Dark Weave, Minor Gift, Wild Spark): no spell-list access grant via feat | `grantSpellList` effect/feat field consumed by spell-pick (`lists` already on spells) | 27 talents |
| TT | 25 | 1 | Trait grants are passive-only: wfrpArmour/wfrpWard/wfrpPsychology/wfrpPassion/wfrpCreature/wfrpAttack cannot be applied by a spell for N rounds or to allies/area | Allow wfrp trait effects in `spellEffects`/timed abilities (duration, target allAllies/area, scaling per 3 SL): AP, Ward, Fear/Terror, Distracting, Frenzy, Bite, flight | Ward Shell, Dusk Shroud, Menace Mantle, Dread Mantle, Battle Fury, Sky Lift |
| MC | 26 | 0 | Condition model too thin: `casting.magic.attribute` = ONE condition x1-3 levels, no duration, no end-test override, no multi-condition, no per-SL levels, no staged condition | `attribute` -> list `conditions:[{condition,levels,perSl,rounds,endTest}]`, or accept wfrp keys in `applyCondition` spell effect (unverified whether it already routes to the wfrp system) | Deck Heave, Brine Lungs, Ore Wrench, Warping Coil, Throttling Dark, Lattice Snare |
| T:ECON | - | 25 | Downtime / income / crafting / endeavour modifiers; wfrp downtime module does not read talents | `downtimeMod` effect keyed by endeavour/skill + hook in `rules/downtime` | Deep Pockets, Gifted Craftsman, Skim the Till |
| CM | 16 | 8 | No characteristic-modifier effect: modifyStat keys are d20 abilities (`strength`..); wfrp WS/BS/S/T/I/Ag/Dex/Int/WP/Fel are read only from the participant slot (`participantChars`) | Register wfrp characteristic stats in the system `abilityStats` vocab (timed + baked) and make `participantChars`/sheet tests add collected modifiers | 10 Boons (+10 X, 6 rounds), Bark Hide, Feral Surge, Owl Counsel; Mighty Arm, Quick Feet, Hale Constitution |
| T:OPT | - | 20 | Talent-granted combat options (spend Momentum/Advantage for extra attack, opposed trick, free attack on charge, trade damage for disarm/defence loss); no reaction triggers `charged`/`struck` | `grantCombatOption` effect + Momentum-spend registry in `combat/momentum.ts`; new reaction triggers | Flurry Strike, Charge Stopper, Counterstrike, Weapon Wrest |
| RT | 13 | 0 | No WFRP resist/opposed test in spell resolution: `resolution` = auto | save (d20 ability) | attack; no Cool/Endurance/Dexterity/Channelling test with onFail effects, no repeated per-round test | `resolution.kind: wfrpTest` {skill|char, difficulty, opposed, onFail/onPass effects, repeat: roundStart} | Honest Tongue, Honeyed Surrender, Slip Grip, Rend the Veil, Truth Bind, Threshold Line |
| WQ | 10 | 0 | No weapon enchant / conjured weapon: quality grants (Magical, Damaging, ignore AP, Unbreakable), damage by char bonus, ablaze/bleed on hit for N rounds, temporary weapon | Timed `weaponBuff` {qualities, damage formula, onHit condition} (extends hitRider/damageBonus) + `conjureItem` | Blaze Brand, Hallowed Hammer, Reaper Blade, Conjured Edge, Temper Bands |
| CRIT | 10 | 0 | No critical-wound / disease / poison / Corruption effects (heal crit, roll twice take better, festering wound, cure disease, remove Corruption) | `critWound` {heal|inflict|rerollBetter}, `cureAffliction` {poison|disease}, `corruption` {gain|remove} bound to wfrp crit/corruption modules | Merciful Tears, Septic Bloom, Cleansed Slate, Draw the Poison, Cruel Cut Boon, Reprieve |
| SM | 8 | 0 | Summon rules: creature chosen at cast / from table, lifetime "until sunrise", obey one literal command, opposed control test, undead start Prone; existing `summon`/`raiseDead`/`transform` fit d20 units only | Summon effect with `fromTable|chosenUnit`, `lifetime`, `controlTest`, start condition; reuse bestiary units | Pack Howl, Wild Ally, Grave Rising, Bone Binding, Night Mount, Rend the Veil |
| TB | 7 | 0 | Creature-tag filtered barriers/auras: undead/fiend/mutant cannot enter/leave, become unstable, Broken inside, no Corruption | Zone filter by creature tag (`targetCreatureType` condition exists) + `blockEntry`/`aura` effects on `createTerrain`/`anchoredZone` | Eightfold Seal, Quiet Circle, Sanctum Glow, Fiend Sunder, Purging Halo |
| SINGLE | 7 | 0 | One-offs: INV invisibility/hidden state (Cloak of Nothing); CHOICE spell chosen at cast (Fickle Gift, `grantSpell` fixed id); LOC hit-location choice; EXEC coup-de-grace kill (Mercy Stroke); RDR damage redirection plus TB (Shouldered Pain; `guard` exists); EXA free Move/Action to a target (`grantAction` is self-only); ZMOVE steerable lingering zone (Carrion Cloud) | One small effect/flag each | - |
| FP | 6 | 0 | No Fortune/Fate/Resilience pool effect (gain, shared pool, force reroll) | `fortune` effect {gain|share|forceReroll} on the wfrp state slot | Loaded Fate, Omen Reading, Fickle Omen, Ill-Starred Mark |
| COND | 4 | 0 | Target/terrain-conditional riders: backfire unless target weak/cowardly, extra vs fiends/undead, needs bare ground | More `Condition` types: targetHasTag, onTerrain, targetStatCompare | Cold Verdict, Spirit Pyre, Soil Vigour, Elemental Exhale |
| SD | 3 | 1 | Spell-defence modifiers: -SL to incoming spells, +SL to dispel, cannot cast | `castMod` effect (incoming/outgoing SL, dispel bonus) read by `wfrpCastTest`/dispel | Spellward Shout, Ribbon Guard, Shame Ward Boon; Spell Ward |
| ZC | 3 | 0 | Zone applies wfrp conditions on enter/turn (attribute is applied once at cast) | Zone trigger effects accept wfrp conditions (verify `ZoneTriggerSchema`) | Briar Thicket, Furnace Burst, Murk Bank |
| DT | 3 | 0 | Delayed next-round effects and formula-distance teleport (`teleportSelf` has no distance) | `delay:{round|turnStart}` on any effect (generalise `pendingHits`), `teleportSelf.distance` | Burrow Pool, Falling Star, Short Step, Dark Door |
| AR | 3 | 0 | Armour-ignore variants: `magic.ignore` only ap|tbAp; no "ignores leather/fur/metal", no chosen hit location | `ignore` list of armour materials/locations; `chooseLocation` flag | Gilded Javelin, Forked Arc, Elemental Exhale |
| FACE | 2 | 0 | Facing / line-of-sight target filter ("everyone who faces/looks at you") | Targeting filter `facing`/`sees` from map facing data | Blinding Standard, Flare Flash |
| MAXW | 2 | 0 | Max-Wounds reduction and lifesteal ratio (2 dealt = -1 max, +1 healed) | Negative `maxHpBoost` with duration + `leech` ratio on dealDamage | Soul Draw, Vital Siphon, Fiend Sunder |

Biggest lever: **TM (test modifier) + CM (characteristic modifier)** = one pair of system hooks unlocking ~54 skill-test talents, 8 characteristic talents, 10 Boons and ~16 characteristic-buff spells. Then **TT** (timed trait grants) and **MC** (richer conditions) are mostly schema loosening: the runtime logic exists. NC (68 spells) is a model decision (utility mode), not a code gap.

## 3. Fillable today with existing effect kinds

Spells (183 manual): **y = 5**, **p = 39**, **n = 139**.
- y (fully expressible now): Gloom Sight (`flag sense darkvision`), Owl Eyes (`sense truesight`), Shrug It Off Boon (`cleanse`), Quick Wits Boon (`modifyStat initiative +10`, timed), Short Step (`teleportSelf`, distance formula lost).
- p (core fillable, riders stay text), examples: Blaze Brand, Hallowed Hammer, Frostbite Bolt, Temper Bands (`damageBonus` timed + `hitRider`); Mantle Ward, Shield Wall Glow, Scale Mirage (`modifyStat armor` as an AP approximation, location/AP semantics unverified); Cinder Mantle (`resistance fire 100%`); Acid Veins (`thorns`); Drowse Touch (`attribute unconscious`); Wild Shape (`transform`); Night Mount, Bone Binding, Grave Rising, Herd Command, Gentle Beast (`summon`/`raiseDead`/`charm`); Rallying Embers, Cradle Relief (`cleanse`); Vigour of the Dead (`grantAction`); Fickle Gift (`grantSpell`, fixed id); Stag Leap (`modifyStat speed`).
- Net: ~44 of 183 (24%) can get structured data without engine work, only 5 cleanly. 139 need at least one new capability (68 of them just need a utility model, NC). So "210 empty" is mostly NOT a data problem: 27 are already done via attribute; the 183 manual ones are ~76% blocked by engine gaps. Cheapest unlocks in order: timed wfrp trait effects (TT, ~25 spells), richer `attribute` (MC, ~26), characteristic stats (CM, ~16 spells + 8 talents), then `testMod` (5 spells, ~54 talents), `wfrpTest` resolution (RT, 13).

Talents (246): **y = 5** (Bitter Grudge x3 = `wfrpPassion hatred group`; Simmering Fury = `wfrpPassion frenzy`; Swift Stride = `modifyStat speed +6 ft`), **p = 6** (Telling Shot / Heavy Hitter / Reckless Rush = `damageBonus` without the Advantage/charge/armour rider; Dread Aspect = `wfrpPsychology fear` without the nerve test; Deep Sight / Twilight Eyes = `sense` flag), **note = 27** (narrative only), n = 184. About 54 more say "Advantage on X tests" / "+1 SL on Lore (X)": expressible only after `testMod`. Note: all 8 characteristic-bonus talents (+5 per rank) are CM-blocked.

Caveats: (a) `applyCondition` with wfrp keys inside `spellEffects` was not verified; the working route is `casting.magic.attribute`. (b) `modifyStat armor` vs wfrp per-location AP not verified. (c) Several "native" FULL spells are short flavour texts; their true book rider text was already trimmed in the description, so FULL means "data matches description".

## 4. Per-item list (grouped by status | gap keys | fill)

Gap keys: NC utility, TT timed trait, MC condition model, CM characteristic mod, RT wfrp test, WQ weapon enchant, CRIT crit/disease/corruption, SM summon rules, TB tag barrier, FP fortune pool, TM test mod, COND conditional rider, ZC zone condition, DT delay/teleport formula, AR armour-ignore variants, SD spell defence, FACE facing, MAXW max-Wounds drain, INV/CHOICE/LOC/EXEC/RDR/EXA/ZMOVE one-offs, SK skill-test talent, NARR narrative, GATE casting gate, ECON downtime, OPT combat option, TERRAIN/ATKPEN/ONCE/IMM/CG/CASTMOD/HEALMOD/CORR/RES misc talent hooks, DMG damage rider, SENSE senses. fill: y expressible now, p core part only, n blocked, note display-only, done already structured.

### SPELLS (252)

Format: `STATUS | gap keys | fill` then names. fill: y = expressible today, p = core part expressible (riders remain text), n = blocked by gap, note = only a display `note` effect makes sense, done = already structured.

- `FULL | — | done` (41): Arcing Strike; Bramble Snare; Burst Orb; Chill Breath; Cinder Cloud; Crow-Knot Curse; Dazzle; Ember Dart; Fen Fog; Flame Curtain; Gloam Daze; Grasping Shadows; Hearth Mending; Hearth Spark; Hearthfire Smite; Hearthward Rebuke; Hollow Scream; Hush of the Hearth; Ill Gaze; Lance Bolt; Last Light; Leech Touch; Mending Moss; Mercy of the Hearth; Muffle; Pall of Dread; Pyre Lance; Searing Brand; Shade Bolt; Shove Wave; Smiting Ash; Smoke Veil; Snare Roots; Soothing Touch; Sour Blood; Spark Flick; Static Bite; Stilling Word; Tripwire Hex; Twin Star Fall; Withering Glance
- `PARTIAL | AR/LOC | n/a` (1): Gilded Javelin
- `PARTIAL | AR/MC | n/a` (1): Forked Arc
- `PARTIAL | COND | n/a` (4): Cold Verdict; Elemental Exhale; Soil Vigour; Spirit Pyre
- `PARTIAL | CRIT | n/a` (4): Cleansing Burn; Gentle Hands; Mending Gleam; Rotten Stream
- `PARTIAL | DT/MC | n/a` (1): Falling Star
- `PARTIAL | FACE | n/a` (1): Blinding Standard
- `PARTIAL | MAXW | n/a` (1): Soul Draw
- `PARTIAL | MAXW/MC | n/a` (1): Vital Siphon
- `PARTIAL | MC | n/a` (7): Binding Wrap; Brine Lungs; Lattice Snare; Mending Surge; Pale Mending; Sear Seal; Throttling Dark
- `PARTIAL | MC/AR | n/a` (1): Ore Wrench
- `PARTIAL | MC/TB | n/a` (1): Spirit Whirl
- `PARTIAL | MC/ZC | n/a` (1): Murk Bank
- `PARTIAL | TB/RT | n/a` (1): Howling Skull
- `PARTIAL | ZC | n/a` (1): Briar Thicket
- `PARTIAL | ZC/MC | n/a` (1): Furnace Burst
- `PARTIAL | ZMOVE/MC | n/a` (1): Carrion Cloud
- `NONE | CHOICE | p` (1): Fickle Gift
- `NONE | CM | n` (14): Bark Hide; Clear Head Boon; Deft Fingers Boon; Feral Surge; Iron Hide Boon; Keen Hand Boon; Light Fingers Boon; Light Foot Boon; Owl Counsel; Silver Tongue Boon; Stalker Pelt; Stout Heart Boon; Strong Arm Boon; Sure Aim Boon
- `NONE | CM | p` (1): Quicksilver Mind
- `NONE | CRIT | n` (6): Cleansed Slate; Cruel Cut Boon; Draw the Poison; Merciful Tears; Reprieve; Septic Bloom
- `NONE | DT | p` (1): Burrow Pool
- `NONE | DT/MC | p` (1): Dark Door
- `NONE | EXA | p` (1): Vigour of the Dead
- `NONE | EXEC | n` (1): Mercy Stroke
- `NONE | FACE/MC | p` (1): Flare Flash
- `NONE | FP | n` (6): Fickle Omen; Ill-Starred Mark; Loaded Fate; Omen Glance; Omen of Ruin; Omen Reading
- `NONE | INV | n` (1): Cloak of Nothing
- `NONE | MC | p` (8): Deck Heave; Drowse Touch; Gentle Beast; Monk Fortitude; Pinprick Doll; Rallying Embers; Shaft Turning; Soothing Hush
- `NONE | NC | n` (67): Age Mask; Barren Touch; Beastsense; Bond Blessing; Borrowed Face; Borrowed Mask; Candle Gust; Carried Whisper; Charged Draught; Clear Cup; Cradle Kin; Death Knell; Distant Ear; Dreamless Cup; Dry Cloak; Fading Memory; Fang and Feather Speech; Favouring Gale; Fever Ease Boon; Fiend Scent; Frost Pelt; Fruitful Plea; Gilt Illusion; Green Canopy; Hat Critter; Haunted Hearth; Hearth Cheer; Huntmaster Trail; Hush Field; Lantern Glow; Larder Keeping; Last Whisper; Leaf Light Tread; Loam Meal; Lost Flock Sight; Mire Stride; Nudge; Open Door Riddle; Palm Flame; Palm Hop; Parting Rite; Phantom Murmurs; Plain Veil; Prowler Sight; Quick Mould; Reforge Edge; Root Survey; Scout Sight; Smelt Touch; Soft Iron; Spanning Light; Stilled Sails; Sudden Orchard; Surface Stride; Tainted Sense; Thought Slip; Thumb Spring; Tide Larder; True North Sense; Tumbler Ease; Unseen Hand; Warding Knot; Web of Seeming; Weight Shift; Wilt Mending; Wisp Lanterns; Witness Aura
- `NONE | NC/DUR | p` (1): Acid Veins
- `NONE | RDR | p` (1): Shouldered Pain
- `NONE | RT | n` (10): Honest Heart Boon; Honest Tongue; Honeyed Surrender; Pain Turned Sweet; Plague Mist; Rend the Veil; Slip Grip; Threshold Line; Truth Bind; Warping Coil
- `NONE | RT/CM | n` (1): Unmake Minor Fiend
- `NONE | SD | n` (3): Ribbon Guard; Shame Ward Boon; Spellward Shout
- `NONE | SM | p` (8): Bone Binding; Crawling Plague; Grave Rising; Herd Command; Night Mount; Pack Howl; Wild Ally; Wild Shape
- `NONE | TB | n` (4): Eightfold Seal; Fiend Sunder; Quiet Circle; Sanctum Glow
- `NONE | TB | p` (1): Purging Halo
- `NONE | TM | n` (4): Calm Mind; Second Chance Boon; Snapped Laces Hex; Unswayed Judge
- `NONE | TM/MC | p` (1): Cradle Relief
- `NONE | TT | n` (19): Battle Fury; Betrayal Whisper; Brow Blaze; Dread Mantle; Dusk Shroud; Fang Gift; Flicker Wreath; Hate the Wicked; Held Breath Boon; Menace Mantle; Mirage Swirl; Overhead Bastion; Radiant Zeal; Reaper Mien; Sky Lift; Stag Leap; Steadfast Ranks; Ward Shell; Winter Glare
- `NONE | TT | p` (5): Cinder Mantle; Mantle Ward; Scale Mirage; Shield Wall Glow; Static Cage
- `NONE | TT/RT | p` (1): Pack Frenzy
- `NONE | WQ | n` (3): Claw Bloom; Conjured Edge; Reaper Blade
- `NONE | WQ | p` (7): Blaze Brand; Blessed Spear; Even-Handed Blade; Frostbite Bolt; Hallowed Edge Boon; Hallowed Hammer; Temper Bands
- `NONE | — | y` (5): Gloom Sight; Owl Eyes; Quick Wits Boon; Short Step; Shrug It Off Boon

### TALENTS (246)

Format: `STATUS | gap keys | fill` then names. fill: y = expressible today, p = core part expressible (riders remain text), n = blocked by gap, note = only a display `note` effect makes sense, done = already structured.

- `FULL | — | done` (24): Alert Sleeper; Ambusher; Battle Instinct; Blade Practice; Both-Handed; Cudgel Work; Fencer's Footwork; Hearty Eater; Keen Sighting; Knife Thrower; Last Stand Grit; Oarsman's Back; Oxen Constitution; Pack Mule; Saddle Acrobat; Sharp Senses; Shield Drill; Snap Reaction; Steady Aim; Tavern Brawler; Tough Hide; Twin Blades; Veteran's Poise; Watchful
- `PARTIAL | DMG | p` (3): Heavy Hitter; Reckless Rush; Telling Shot
- `PARTIAL | SENSE | p` (2): Deep Sight; Twilight Eyes
- `PARTIAL | TT | p` (1): Dread Aspect
- `NONE | ATKPEN | n` (8): Crack Marksman; Long Shot; Measured Blow; Penance Bearer; Pinpoint Shot; Powder Hand; Swift Reload; Tight-Quarters Fighter
- `NONE | CASTMOD | n` (4): Battle Weaver; Clean Incantation; Steadied Weave; Wrathful Prayer
- `NONE | CG | n` (4): Hard Head; Slow to Bleed; Stout Heart; Stubborn Grit
- `NONE | CM | n` (8): Deft Hands; Hale Constitution; Level Head; Mighty Arm; Quick Feet; Sharp Mind; Steady Shooter; Winning Ways
- `NONE | CORR | n` (1): Untainted Soul
- `NONE | ECON | n` (25): Artist's Gift (Calligraphy); Artist's Gift (Painting); Artist's Gift (Sculpture); Artist's Gift (Weaving); Deep Pockets; Dose Maker; Double Life; Dutiful Aide; Game Finder; Gentle Birth; Gifted Craftsman (Carpenter); Gifted Craftsman (Cook); Gifted Craftsman (Mason); Gifted Craftsman (Smith); Gifted Craftsman (Tanner); Gifted Craftsman (Weaver); Jack of Repairs; Lawless Earner; Line and Net; Masterwork Maker; Respected Rogue; Seasoned Tradesman (Brewer); Seasoned Tradesman (Carpenter); Seasoned Tradesman (Smith); Skim the Till
- `NONE | GATE | n` (27): Dark Weave (Grave); Dark Weave (Pact); Lore Casting (Alloy); Lore Casting (Dusk); Lore Casting (Embers); Lore Casting (Firmament); Lore Casting (Gloam); Lore Casting (Radiance); Lore Casting (Verdance); Lore Casting (Wilds); Minor Gift; Patron's Boon (Banner); Patron's Boon (Deep Wood); Patron's Boon (Forge-Fathers); Patron's Boon (Forged Crown); Patron's Boon (Gambler); Patron's Boon (Green Cradle); Patron's Boon (Hearth); Patron's Boon (Mercy); Patron's Boon (Scales); Patron's Boon (Still Hour); Patron's Boon (Tide); Patron's Boon (Winter Wolf); Rite Keeper (Banner); Rite Keeper (Mercy); Rite Keeper (Tide); Wild Spark
- `NONE | HEALMOD | n` (2): Fast Mender; Field Bandager
- `NONE | IMM | n` (6): Unafraid (Beasts); Unafraid (Constructs); Unafraid (Cultists); Unafraid (Horrors); Unafraid (Raiders); Unafraid (Restless Dead)
- `NONE | NARR | n` (8): Face Changer; Lettered; Memory Palace; Relic Sense; Sacred Sight; Unremarked; Weave Seer; Weave Sense
- `NONE | NARR | note` (12): Crowd Reader; Green Thumb; Long Memory; Marked Fate; Night Owl; Parade-Ground Voice; Quick Study; Saddle Hardened; Stone Sense; Tongue for Tongues; Way with Beasts; Weather Eye
- `NONE | ONCE | n` (6): Always Ready; Focused Mind; Hardened Against (Cold); Hardened Against (Plague); Hardened Against (Poison); Roadside Brewer
- `NONE | OPT | n` (20): Battle Press; Blade Bind; Blood Fury; Bolt for It; Charge Stopper; Counterstrike; Diversion; Dogged Pursuit; False Attack; Field Commander; Flurry Strike; Formation Drill; Giant's Bane; Grim Resolve; Quibbler; Quick Draw; Short-Blade Trick; Turn the Tables; Vital Strike; Weapon Wrest
- `NONE | RES | n` (1): Fortune's Favour
- `NONE | SD | n` (1): Spell Ward
- `NONE | SK | n` (54): Accent Mimic; Alley Prowler; Alms Charm; Barge Hand; Coin Lore; Danger Sense; Deck Steady; Deep Scholar (Folklore); Deep Scholar (Genealogy); Deep Scholar (Heraldry); Deep Scholar (History); Deep Scholar (Law); Deep Scholar (Medicine); Deep Scholar (Metallurgy); Deep Scholar (Politics); Deep Scholar (Riverways); Deep Scholar (Science); Deep Scholar (Spirits); Deep Scholar (Wrecks); Easy Talker; Fast Runner; Fervent Cause (Faith); Fervent Cause (Guild); Fervent Cause (Homeland); Gaming Streak; Helm Craft; Inner Compass; Iron Stomach; Keen Sense (Smell); Keen Sense (Taste); Keen Sense (Touch); Lip Reader; Looming Menace; Page Turner; Palm Greaser; Plot Weaver; Quick Reckoner; Rallying Voice; Sea Dog; Seasoned Reveller; Snare Wise; Spellbinding Speaker; Spring Back; Spring Legs; Stacked Deck; Striking Looks; Tail Master; Trouble Sniffer; True Ear; Tunnel Stalker; Unbowed Will; Wall Climber; Whip Hand; Wildwalker
- `NONE | SK | note` (15): Court Manners; Fast Talker; Haggler's Instinct; Keen Ears; Lamp-Lit Studies; Light Fingers; Light Step; Lock Whisperer; River Reader; Road-Worn; Silver Tongue; Steady Hands; Steel Nerves; Trail Sense; Underfoot
- `NONE | TERRAIN | n` (9): Born Swimmer; Feline Landing; Supple Frame; Terrain Strider (Coastal); Terrain Strider (Desert); Terrain Strider (Rocky); Terrain Strider (Tundra); Terrain Strider (Wetland); Terrain Strider (Woodland)
- `NONE | — | y` (5): Bitter Grudge (Beasts); Bitter Grudge (Raiders); Bitter Grudge (Restless Dead); Simmering Fury; Swift Stride
