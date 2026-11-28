# Gap analysis: SRD spells M-Z (202 prod rows, executionMode all `native`)

Slice = names starting M..Z after trim. Includes 57 monster-action rows (level 0, name has a parenthesised creature) and 18 cantrips. Read-only analysis; no DB/code touched.

## Engine vocabulary learned (short)

- Spell = `targeting` (self/ally/enemy/allyDead/area/template+optional `zone`/allAllies/allEnemies/everyone) + `resolution` (auto/save{half|none, tags}/attack) + `spellEffects` = BASE effects (modifyStat, damageBonus, flag, note, grantAction, dealDamage, heal, tempHp, dot, hot, berserk, charm, applyCondition{saveEnds,breakOnDamage,escapeDc,levels}, restoreSpellSlot, drain, cleanse, mark, removeMark, guard, summon, raiseDead, maxHpBoost, push<=30, help, randomOf) + spell-only (chooseOne, inputDice, grantCast, hitRider, moveSelf, teleportSelf, createTerrain{wall|difficult}, anchoredZone, burst, moveSummon, summonInline, transform, grantSpell, phantom, interruptCast).
- `note` = text only, no engine behaviour (docs: "вміння лишаються note"). `mark` = tagged state carrying no rule on its own (used by conditions `hasMark`, perMark bonuses, auto-reaction anchors); in this slice 46 spells have only mark+note = purely DM-resolved placeholders. `flag` = real engine flags (resistance, advantageForAttackers, conditionImmunity, sense, ...).
- Zones: template `zone{rounds,terrain[difficult|obscured|blocksSight],onEnter/onTurnStart/onExit{save,effects,saveHalf}}`; `anchoredZone` follows the caster. Reactions: `cost: reaction` + Counterspell window + `grantCast` auto-reactions; docs: already processed hits are not replayed retroactively.
- Save DC is derived from the caster (`spellSaveDc`); spell rows hold no fixed DC. Monster-action rows (DC 11-27 in text) therefore depend on the monster unit stats: UNVERIFIED cross-cutting risk (key FIXED_SAVE_DC), not counted in verdicts.

## 1. Totals

| Verdict | Count |
|---|---|
| FULL | 42 |
| PARTIAL | 111 |
| NONE | 49 |
| Total | 202 |

- Monster-action rows: 57 (FULL 14, PARTIAL 43, NONE 0). Real spells: 145.
- PARTIAL spells whose ONLY problem is a data bug (engine could express it): 14. Rows carrying any data bug: 76.
- Verdict policy: judged on current stored data vs rules text. Cosmetic/flavour clauses (appearance, aging, smells) and "approximately right" stand-ins (e.g. cube size, duration rounding) do not downgrade; a combat-relevant clause that is missing does.
- mark+note-only rows are NONE. Concentration, duration and upcast fields are present in the data and were not audited line by line.

## 2. Missing engine capabilities (sorted by number of spells)

| # | Capability key | Spells | Examples | What the engine needs |
|---|---|---|---|---|
| 1 | `ILLUSION_INFO` | 18 | Major Image, Message, Mind Blank, Mind Spike, Minor Illusion | illusions, divination, detection, communication, anti-scrying. Needs: new out-of-combat "information/perception" model: visibility-by-viewer (phantom exists only for combat), per-creature perceived state, detection/scry results shown to DM/players; or a first-class `utility` spell kind with DM-resolved log entry instead of mark+note |
| 2 | `OOC_UTILITY` | 14 | Magic Mouth, Meld into Stone, Modify Memory, Prestidigitation, Private Sanctum | exploration/narrative utility (tricks, languages, breathing, food, rituals), no combat effect. Needs: out-of-combat model: spell kind `utility` with duration timer on the sheet/world map and optional world-map hooks (water walk/breathing as terrain-permission flags); today only note/mark text |
| 3 | `TARGET_FILTER_STATE` | 13 | Paralyzing Tentacles, Pummel, Quick Grapple, Swallow, Swallow | targeting requires/filters target state or size (grappled by caster, prone, Medium or smaller). Needs: extend SpellTargetFilter with `conditions`, `grappledBySelf`, `maxSize` (today creatureTypes/tags/maxCr/movement) |
| 4 | `ACTION_COOLDOWN` | 7 | Noxious Miasma, Noxious Miasma, Scorching Sands, Scorching Sands, Toxic Ink | monster action "cannot be used again until start of next turn"/recharge. Needs: spell `limits`: cooldownRounds / recharge d6 (abilities have limits, spells do not) |
| 5 | `OBJECT_TERRAIN_MANIP` | 7 | Mage Hand, Mending, Mirage Arcane, Move Earth, Passwall | reshaping/repairing/creating objects and terrain outside the grid-terrain kinds. Needs: object/terrain model: map objects with state, `createTerrain` kinds beyond wall/difficult (reshape, passage, open/close), item repair; or DM-resolved object action |
| 6 | `ENGULF_SWALLOW` | 6 | Swallow, Swallow, Swallow, Swallow, Swallow | swallow/engulf: removed from grid, total cover, per-turn damage, escape by damage. Needs: `engulf` state linking victim to host; victim leaves grid, takes dot, released at host death/damage threshold |
| 7 | `EXTRADIM_TELEPORT` | 5 | Plane Shift, Teleport, Teleportation Circle, Transport via Plants, Word of Recall | travel beyond the map: plane shift, teleport others/long range, word of recall, circles, plant transport. Needs: teleport effect for other participants and for off-map/world-map destinations (`teleport{target,destination}`), party-removal-from-scene + return; `teleportSelf` is self and in-map only |
| 8 | `STAGED_SAVE` | 5 | Sleep, Sleep Breath, Sleep Breath, Sleep Breath, Sleep Breath | multi-stage save progression (Sleep: incapacitated -> repeat save -> unconscious). Needs: `applyCondition.then{saveEnds,onFail:effects}` chained stage |
| 9 | `BARRIER_ZONE` | 4 | Magic Circle, Prismatic Wall, Private Sanctum, Tiny Hut | zone/dome that bars movement or spells, or protects inside. Needs: zone triggers for "may not enter", "spells <= level N blocked", "cannot be targeted from outside"; today zones only do terrain + onEnter/onTurnStart/onExit effects |
| 10 | `EXTRADIM_SPACE` | 4 | Magnificent Mansion, Rope Trick, Secret Chest, Sequester | extradimensional/pocket spaces, hidden storage, suspended animation. Needs: pocket-space model: participants removed from the grid and parked in a named space with enter/exit rules; or world-map "sub-location" entity |
| 11 | `LIGHT_VISION` | 4 | Produce Flame, See Invisibility, Shining Smite, Starry Wisp | light/darkness, truesight-like "see invisible", target glows and loses Invisible. Needs: light sources + visibility rules; flag `seeInvisible`, mark `glowing` that cancels invisible (vision/ and fog/ modules exist) |
| 12 | `MIND_CONTROL_COMMAND` | 4 | Mass Suggestion, Modify Memory, Planar Binding, Suggestion | charm/suggestion/binding where the controller issues commands or the DM adjudicates the order. Needs: today `charm` flips side and `charmed` is a bare condition; add command-aware control (controller picks target/action for the creature on its turn) or DM-prompt flow |
| 13 | `SUMMON_STATBLOCK` | 4 | Phantom Steed, Planar Ally, Simulacrum, Summon Dragon | summons are fixed ad-hoc stat blocks (max 2 attacks), no multiattack/abilities/copy of a creature. Needs: `summonInline` -> allow `unitId` reference (copy/library stat block), multiattack, resistances/abilities, control rules (shares initiative, obeys commands) |
| 14 | `TEMPLATE_SIZE_CAP` | 4 | Mind-Rending Roar, Storm of Vengeance, Thunderous Bellow, Tsunami | areas larger than 120 ft (emanation 300 ft, radius 300 ft, cone 150 ft). Needs: raise `template.size` max (120 now) or add `battlefield-wide` shape; also single `enemy` stand-ins for storm/tsunami |
| 15 | `WALL_OBSTACLE` | 4 | Tsunami, Wall of Ice, Wall of Thorns, Wind Wall | walls with orientation/panels/dome, LoS or projectile blocking, damage on pass, layers. Needs: createTerrain only `wall|difficult` as cell/line without damage/LoS; add shapes (line/dome/panels), `blocksSight`/`blocksProjectiles`, zone damage on cross, HP |
| 16 | `EFFECT_BRANCH_BY_TARGET_STATE` | 3 | Nightmare, Power Word Stun, Shield Bash | effect depends on target HP/size/state. Needs: spell effects have no conditions: add `if` conditions (hpAtMost, size, hasCondition) to spell effects/riders, reusing ability `Condition` schema |
| 17 | `PUSH_RANGE_LIMIT` | 3 | Repulsion Breath, Repulsion Breath, Repulsion Breath | push farther than 30 ft. Needs: raise `push.feet` max (30) |
| 18 | `SHAPE_STATBLOCK` | 3 | Polymorph, Shapechange, True Polymorph | stat-block replacement / shapechange / object<->creature. Needs: `transform` is limited to unitId or pick{creatureType} for the target; add caster-chosen form from library with CR cap (`maxCr` exists in target filter), temp-HP-from-form, form actions, revert on 0 HP, object forms |
| 19 | `BREAKABLE_RESTRAINT` | 2 | Web, Web Strand | restraint tied to a destructible web object (AC/HP). Needs: restrained condition ended by damaging a linked object (`restraintHp`) |
| 20 | `CHOICE_AT_CAST` | 2 | Protection from Energy, Resistance | caster picks damage type/option at cast. Needs: `chooseOne` exists (Sorcerous Burst uses it); needed here only as a data fix plus a resistance-per-type option list |
| 21 | `CONDITION_ENDS_ON_OWN_ACTION` | 2 | Mislead, Sanctuary | condition/buff ends when the bearer attacks, casts or deals damage. Needs: applyCondition has `breakOnDamage` (damage taken) only; add `breakOn: attack|cast|damageDealt` (also advantage `consumeOn` has ownAttack only) |
| 22 | `MOVEMENT_MODE` | 2 | Spider Climb, Wind Walk | climb/fly/water speed modes. Needs: speed kinds (walk/climb/fly/swim) as stats + pathing rules; only `speed` exists |
| 23 | `POSSESSION_BODY_SWAP` | 2 | Magic Jar, Possession | possession/body control transfer. Needs: participant control swap effect (side change + stat-block/body swap with return rules) - `charm` flips side only |
| 24 | `TRAP_TRIGGER` | 2 | Programmed Illusion, Symbol | glyph/trap/delayed trigger on proximity or condition. Needs: armed-trigger entity on the map (trigger conditions + stored effects); `anchoredZone` is close but fires on enter/turn only |
| 25 | `WEAPON_STAT_OVERRIDE` | 2 | Shillelagh, True Strike | weapon attacks use another ability/die (Shillelagh, True Strike). Needs: attack-ability override + damage die override effect; `damageBonus` only adds flat |
| 26 | `ZONE_RELOCATE` | 2 | Moonbeam, Sunbeam | moving the area/line with a later action (Moonbeam, Sunbeam). Needs: `moveZone` follow-up via `grantCast` (action/bonus) that re-centres an existing zone; `moveSummon` exists for summons only |
| 27 | `ZONE_SCHEDULED_MULTI` | 2 | Storm of Vengeance, Tsunami | area whose effects change per round (Storm of Vengeance) or recurring wall damage (Tsunami). Needs: `onRound[n]` zone triggers (round-indexed effect lists) |
| 28 | `ACTION_OR_BONUS_ONLY` | 1 | Slow | action XOR bonus action, single attack (Slow). Needs: actionsPerTurn stat is numeric; add economy restriction flag |
| 29 | `ATTACK_REDIRECT_SAVE` | 1 | Sanctuary | attacker must save or pick another target (Sanctuary). Needs: pre-attack gate flag: attacker Wis save or attack lost/retargeted |
| 30 | `BANISH_FROM_MAP` | 1 | Maze | remove target from the map for a duration/until escape. Needs: `banish` effect: participant leaves the grid (like reserve), skips turns, reappears at origin cell, escape check (ability check vs fixed DC) |
| 31 | `BODY_CHANGE_TABLE` | 1 | Reincarnate | random species/body change on revive. Needs: random table result applied to participant (`randomOf` exists for effects, not for body) |
| 32 | `CHECK_BONUS_FLAT` | 1 | Pass without Trace | flat bonus to ability checks/skills (+10 Stealth). Needs: new `modifyCheck{skill,flat}` flag (today only checkAdvantage/Disadvantage, skillProficiency system flag) |
| 33 | `CONCENTRATION_BREAK` | 1 | Sleet Storm | effect that forces loss of concentration. Needs: `breakConcentration` effect (concentration subsystem exists in lib/utils/battle/concentration) |
| 34 | `CONDITION_ENDS_ON_ALLY_ACTION` | 1 | Nightmare | wake/ends when an ally acts on the target. Needs: `wakeBy` action: ally Utilize/Help on a creature removes the condition; `breakOnDamage` already exists |
| 35 | `CURSE_MODEL` | 1 | Remove Curse | curses as a first-class state. Needs: curse condition kind + item attunement; Remove Curse only cleanses conditions |
| 36 | `DAMAGE_LINK` | 1 | Warding Bond | damage mirrored to caster (Warding Bond). Needs: linked-damage flag with tether distance |
| 37 | `DAMAGE_REDUCTION_DICE` | 1 | Resistance | flat/dice reduction of incoming damage (Resistance 1d4). Needs: new effect/flag `damageReduction{dice,perTurn}` |
| 38 | `DEATH_STATE` | 1 | Spare the Dying | stabilize / death-save manipulation. Needs: `stabilize` effect (stop death saves) and survive-at-1-HP flag (documented gaps) |
| 39 | `DECOY_INTERCEPT` | 1 | Mirror Image | decoys/duplicates absorbing hits (Mirror Image). Needs: reaction-less on-hit interception: counter-flag with N decoys, per-hit d6 roll, remove decoy on hit (new flag `decoys`) |
| 40 | `DICE_PENALTY_ON_DAMAGE` | 1 | Ray of Enfeeblement | subtract dice from damage rolls (Ray of Enfeeblement -1d8). Needs: `damageBonus.flat` is an integer: allow negative dice amounts |
| 41 | `DIVIDED_HEAL_POOL` | 1 | Mass Heal | healing pool divided among targets (Mass Heal). Needs: heal `pool` mode: DM/caster distributes N HP across chosen targets at cast time |
| 42 | `ENVIRONMENT_INTERACTION` | 1 | Web | terrain reacting to damage types (fire burns webs). Needs: terrain tags with damage-type reactions |
| 43 | `EXPLODING_DICE` | 1 | Sorcerous Burst | extra die on max roll (Sorcerous Burst). Needs: `exploding` dice option |
| 44 | `EXTRA_TURNS` | 1 | Time Stop | extra full turns while others are frozen (Time Stop). Needs: turn-order manipulation: insert N consecutive caster turns and end-on-affecting-others rule (`grantAction` gives extra actions only) |
| 45 | `FLAG_CONSUME_DISADVANTAGE` | 1 | Vicious Mockery | disadvantage on the next attack only. Needs: `consumeOn: ownAttack` exists for the advantage flag only; add it to `disadvantage` |
| 46 | `FLAG_CREATURE_TYPE_FILTER` | 1 | Protection from Evil and Good | flag only vs specific attacker creature types. Needs: `disadvantageForAttackers`/`advantageForAttackers` lack `vsCreatureTypes` (saveAdvantage has it) |
| 47 | `FORCED_MOVEMENT_ARBITRARY` | 1 | Telekinesis | move creature/object arbitrarily (Telekinesis). Needs: `push` only: from caster, <=30 ft; add `move{to,feet}` chosen by caster |
| 48 | `FORCED_MOVEMENT_VERTICAL` | 1 | Reverse Gravity | falling upward/elevation. Needs: no elevation model; needs z-levels |
| 49 | `LAYERED_BARRIER` | 1 | Prismatic Wall | multi-layer barrier with per-layer effects (Prismatic Wall). Needs: ordered layers each with onEnter save/effect, destroyed in order |
| 50 | `MOUNT_RIDE` | 1 | Phantom Steed | mount/rider mechanics. Needs: rider-carrier link: carrier moves with rider, shared movement, dismount rules |
| 51 | `MOVE_DAMAGE` | 1 | Spike Growth | damage per 5 ft of movement inside area (Spike Growth). Needs: zone `onMove` trigger charged per 5 ft travelled (today onEnter fires once) |
| 52 | `MOVE_PATH_AREA` | 1 | Trampling Charge | move and hit everything on the path. Needs: movement-with-effects: path-based area (charge/trample) |
| 53 | `MULTI_POINT_AREA` | 1 | Meteor Swarm | several independent area centres in one cast (Meteor Swarm: 4 spheres). Needs: template `points` count (N centres chosen by the caster, creatures hit once) |
| 54 | `OPPORTUNITY_ATTACK_BLOCK` | 1 | Shocking Grasp | target cannot make Opportunity Attacks. Needs: flag `noOpportunityAttacks`/condition key (no_reaction is close but blocks all reactions) |
| 55 | `PROJECTILE_BLOCK` | 1 | Wind Wall | barrier that blocks ranged attacks/gas. Needs: zone/terrain flag `blocksRanged` |
| 56 | `RANDOM_TABLE_PER_TARGET` | 1 | Prismatic Spray | per-target random table of outcomes (Prismatic Spray). Needs: `randomOf` exists but is per cast, not rolled per target; add per-target roll + multi-stage ray outcomes (petrify/banish) |
| 57 | `REACTION_RETROACTIVE` | 1 | Shield | reaction that changes the triggering attack (Shield, Counterspell-style). Needs: engine says reactions do not replay processed hits: add "hit pending" window (like counter-window) so +AC can turn a hit into a miss |
| 58 | `REST_BENEFIT_GRANT` | 1 | Prayer of Healing | grant a Short Rest benefit. Needs: `grantRest{short}` effect (hit dice/slots recovery) |
| 59 | `SAVE_ADVANTAGE_VS_CONDITION` | 1 | Protection from Poison | advantage on saves against a named condition. Needs: documented gap in abilities.md: saveAdvantage `vsConditions` |
| 60 | `SAVE_MARGIN_BRANCH` | 1 | Sting | effect depends on failing by 5+. Needs: save `margin` branch on resolution |
| 61 | `SAVE_SUCCESS_IMMUNITY` | 1 | Moan | target becomes immune after a successful save (24 h). Needs: `immuneAfterSave` on save resolution (per-source immunity mark) |
| 62 | `SUMMON_SCALING` | 1 | Summon Dragon | summon stats scale with slot level. Needs: `upcastEvery` exists for count only; add slot-level formulas for ac/hp/attack bonus/damage (e.g. 40+10*(L-5)) |
| 63 | `TELEPORT_THEN_AREA` | 1 | Radiant Teleport | move then affect area at destination. Needs: effect ordering: teleportSelf followed by area centred on destination |
| 64 | `TERRAIN_OBJECT_TARGET` | 1 | Tree Stride | target specific terrain objects (trees, doors). Needs: terrain/objects as targets with types |
| 65 | `UPCAST_BAND` | 1 | Magic Weapon | upcast bonuses in slot-level bands (+1/+2/+3 at 2/4/6). Needs: `upcastBands` table on effect values (documented gap "апкаст за смугою слотів") |
| 66 | `WALL_HP` | 1 | Wall of Stone | destructible wall (AC/HP, break). Needs: terrain object HP/AC + attackable terrain |
| 67 | `WEAPON_ENCHANT` | 1 | Magic Weapon | buff bound to a specific weapon (Magic Weapon). Needs: item-targeted effects: weapon attack/damage bonus tied to an inventory item; spell targets an item, not a creature |
| 68 | `ZONE_TYPE_FILTER` | 1 | Magic Circle | zone effects that depend on creature type/alignment. Needs: `side`/filter in zone triggers by creatureType/tag (mirror SpellTargetFilter) and zone-scoped flags (disadvantage vs type, immunity to charm/fear from type) |

Aggregated themes (spell counts overlap):
- Out-of-combat / information / illusion / travel / pocket-space (ILLUSION_INFO, OOC_UTILITY, EXTRADIM_*, OBJECT_TERRAIN_MANIP): 47 spells - one missing "utility/world" model, not a combat problem.
- Barriers/walls/zones with richer rules (WALL_*, BARRIER_ZONE, ZONE_*, MOVE_DAMAGE, LAYERED_BARRIER, PROJECTILE_BLOCK): 13 spells.
- Spell-effect conditions / target-state filters / staged saves (EFFECT_BRANCH_BY_TARGET_STATE, TARGET_FILTER_STATE, STAGED_SAVE, SAVE_MARGIN_BRANCH, SAVE_SUCCESS_IMMUNITY): 23 spells - cheapest high-yield combat additions (reuse ability `Condition` schema in spell effects).
- Summons / shapechange / control (SUMMON_*, SHAPE_STATBLOCK, MIND_CONTROL_COMMAND, POSSESSION_BODY_SWAP, MOUNT_RIDE): 13 spells.

## 3. Data bugs (engine could already express it)

- Magic Weapon: damageBonus +1 missing (damageBonus effect expressible); effect lands on the ally, not a weapon
- Mass Heal: heal 700 applied to EACH ally (rule: 700 total, divided); cleanse removes all conditions, not only Blinded/Deafened/Poisoned
- Mass Healing Word: single `ally` target; rule says up to 6 -> `area` side ally maxTargets 6
- Mass Suggestion: single `enemy` target instead of up to 12 (`area`); plain `charmed` condition instead of `charm` effect
- Maze: incapacitated 10 rounds as stand-in; no Int check to escape
- Meteor Swarm: second 20d6 bludgeoning component missing (second dealDamage expressible)
- Mind Blank: psychic immunity missing (resistance flag percent 100 expressible); anti-divination text only
- Mind Spike: always-know-location part has no model
- Mirror Image: disadvantageForAttackers is a rough stand-in for the 3 decoys
- Mislead: invisible condition lasts 10 rounds regardless of attacking/casting; double is only a mark
- Modify Memory: advantage on the save when already fighting not expressed
- Moonbeam: modelled as one-shot template, not a zone: template `zone` with onEnter/onTurnStart save+half is expressible (cf. Spike Growth/Spirit Guardians); shapechanger extra damage missing
- Move Earth: difficult-terrain cells as a stand-in only
- Nightmare (Incubus): 4d8 psychic branch missing (dice 0); unconscious applied to everyone for 99 rounds
- Noxious Miasma (Adult Green Dragon): -2 AC until end of next turn missing (modifyStat armor timed expressible)
- Noxious Miasma (Ancient Green Dragon): -2 AC until end of next turn missing (modifyStat armor timed expressible)
- Paralyzing Tentacles (Chuul): paralyzed rider missing (applyCondition paralyzed expressible)
- Pass without Trace: uses skillProficiency flag instead of a +10 Stealth bonus
- Phantasmal Force: template cube/all instead of a single target
- Phantasmal Killer: disadvantage on checks/attacks missing (flag disadvantage expressible); no recurring damage / save-ends (dot + applyCondition saveEnds)
- Planar Ally: negotiation is a note
- Plant Growth: enrichment (out-of-combat) ignored
- Possession (Ghost): only incapacitated applied; control transfer absent
- Power Word Stun: stunned applied regardless of HP; no speed-0 branch; no end-of-turn Con save (saveEnds expressible)
- Prismatic Spray: only one lightning damage effect; per-target ray table is `randomOf`-expressible for the 5 damage rays, not for petrify/banish rays
- Prismatic Wall: dealDamage on a single enemy is unrelated to the rule text
- Produce Flame: follow-up hurl on later turns missing (grantCast expressible)
- Protection from Energy: hard-coded to fire; `chooseOne` over 5 resistance flags is expressible
- Protection from Evil and Good: disadvantageForAttackers hits all attackers, not only the listed types; no charm/fear immunity vs those types
- Protection from Poison: end-Poisoned (cleanse) missing
- Quick Grapple (Bugbear Stalker): escapeDc missing on grappled (applyCondition.escapeDc expressible)
- Radiant Teleport (Solar): teleport itself missing; emanation is centred on the old position
- Ray of Enfeeblement: resolution is `attack` (rule: Con save); damage penalty approximated as -50%; no Str-check disadvantage / repeat save
- Ray of Frost: speed -10 missing (modifyStat speed timed expressible)
- Repulsion Breath (Adult Bronze Dragon): push missing; rule pushes 60 ft but `push` is capped at 30
- Repulsion Breath (Ancient Bronze Dragon): push missing; rule pushes 60 ft but `push` is capped at 30
- Repulsion Breath (Bronze Dragon Wyrmling): push 30 ft missing (push expressible, from caster)
- Repulsion Breath (Young Bronze Dragon): push missing; rule pushes 40 ft but `push` is capped at 30
- Resilient Sphere: damage immunity both ways missing (resistance percent 100 expressible); stand-in via immobilized + disabled attacks
- Resistance: data is +2 saving throw (wrong); 1d4 reduction once per turn has no effect kind
- Scorching Sands (Adult Brass Dragon): speed halved missing (modifyStat speed percent -50 timed expressible)
- Scorching Sands (Ancient Brass Dragon): speed halved missing (modifyStat speed percent -50 timed expressible)
- Searing Smite: modelled as a plain save-based damage spell; hitRider (save.onFail effects) + dot is expressible
- Sequester: invisible + unconscious conditions missing (applyCondition expressible)
- Shatter: Construct save disadvantage not expressed
- Shield: Magic Missile immunity missing (spellImmunity flag expressible)
- Shillelagh: flat +3 melee damage is arbitrary
- Shining Smite: advantage-for-attackers rider on the target missing (advantageForAttackers expressible)
- Silence: Deafened and Thunder immunity missing (expressible)
- Sleet Storm: not a zone: template `zone` (terrain difficult/obscured, onEnter/onTurnStart save -> prone) is expressible
- Slow: speed half and no-reaction missing (modifyStat speed, `no_reaction` expressible)
- Spider Climb: upcastTargets missing
- Spores (Vrock): recurring 1d10 poison while Poisoned missing (dot linkedToCondition expressible)
- Steam Breath (Steam Mephit): speed -10 missing (modifyStat speed timed expressible)
- Stinking Cloud: not a zone: template `zone` (obscured, onTurnStart save -> poisoned) is expressible
- Sunbeam: Blinded rider missing (applyCondition blinded expressible); repeat line (grantCast) missing
- Sunburst: Blinded 1 min + repeat Con save missing (applyCondition blinded saveEnds expressible)
- Swallow (Behir): no damage effect; 6d6 acid per turn missing (dot linkedToCondition)
- Swallow (Kraken): acid dot missing
- Swallow (Purple Worm): acid dot missing
- Swallow (Remorhaz): acid/fire dot missing
- Swallow (Tarrasque): acid dot missing
- True Polymorph: disable_spell_casting/disable_ranged_attacks are unrelated stand-ins
- True Strike: no attack with spellcasting ability; advantage flag is a stand-in
- Vicious Mockery: disadvantage on next attack missing (flag disadvantage expressible)
- Vitriolic Sphere: resolution onSuccess=none (rule: half of the initial damage); delayed 5d4 at end of next turn missing (dot expressible)
- Vortex (Invisible Stalker): recurring 2d6 thunder while grappled and no verbal casting missing (dot linkedToCondition, disable_spell_casting expressible); escapeDc missing
- Wall of Force: wall is a `cell` shape of 20 cells; dome/globe shapes absent
- Wall of Ice: no wall created: createTerrain wall + zone expressible; only a single-target damage effect
- Wall of Thorns: no wall/zone: template `zone` (difficult + onEnter damage, terrain blocksSight) expressible
- Warding Bond: resistance to all damage missing (expressible)
- Web: difficult terrain / lightly obscured zone missing (template zone expressible)
- Weird: per-turn repeat Wisdom save with frightened/ recurring damage missing (applyCondition frightened saveEnds expressible)
- Whelm (Water Elemental): Restrained, suffocation, 2d8 per turn missing (dot linkedToCondition expressible)
- Whirlwind (Air Elemental): push 20 ft missing (push expressible); Medium-or-smaller size filter missing
- Wind Wall: no wall/zone; only a single-target damage effect

Recurring bug patterns: (a) persistent areas stored as one-shot templates (Moonbeam, Sleet Storm, Stinking Cloud, Web, Wall of Ice/Thorns/Wind); (b) speed/AC/Blinded/prone riders from monster actions omitted although modifyStat/applyCondition/push exist; (c) recurring damage with a condition omitted although `dot.linkedToCondition` exists; (d) choose-at-cast spells hard-coded to one option (Protection from Energy, Resistance); (e) multi-target spells stored as single `ally`/`enemy` targeting (Mass Healing Word, Mass Suggestion).

## 4. Per-spell list (name - verdict - capability keys)

- Mage Armor - FULL - none
- Mage Hand - PARTIAL - OBJECT_TERRAIN_MANIP
- Magic Circle - NONE - BARRIER_ZONE,ZONE_TYPE_FILTER
- Magic Jar - NONE - POSSESSION_BODY_SWAP
- Magic Missile - FULL - none
- Magic Mouth - NONE - OOC_UTILITY
- Magic Weapon - PARTIAL - WEAPON_ENCHANT,UPCAST_BAND [bug]
- Magnificent Mansion - NONE - EXTRADIM_SPACE
- Major Image - NONE - ILLUSION_INFO
- Mass Cure Wounds - FULL - none
- Mass Heal - PARTIAL - DIVIDED_HEAL_POOL [bug]
- Mass Healing Word - PARTIAL - none [bug]
- Mass Suggestion - PARTIAL - MIND_CONTROL_COMMAND [bug]
- Maze - PARTIAL - BANISH_FROM_MAP [bug]
- Meld into Stone - NONE - OOC_UTILITY
- Mending - NONE - OBJECT_TERRAIN_MANIP
- Message - NONE - ILLUSION_INFO
- Meteor Swarm - PARTIAL - MULTI_POINT_AREA [bug]
- Mind Blank - PARTIAL - ILLUSION_INFO [bug]
- Mind Spike - PARTIAL - ILLUSION_INFO [bug]
- Mind-Rending Roar (Sphinx of Lore) - PARTIAL - TEMPLATE_SIZE_CAP
- Minor Illusion - NONE - ILLUSION_INFO
- Mirage Arcane - NONE - ILLUSION_INFO,OBJECT_TERRAIN_MANIP
- Mirror Image - PARTIAL - DECOY_INTERCEPT [bug]
- Mislead - PARTIAL - ILLUSION_INFO,CONDITION_ENDS_ON_OWN_ACTION [bug]
- Misty Step - FULL - none
- Moan (Cloaker) - PARTIAL - SAVE_SUCCESS_IMMUNITY
- Mockery (Satyr) - FULL - none
- Modify Memory - PARTIAL - MIND_CONTROL_COMMAND,OOC_UTILITY [bug]
- Moonbeam - PARTIAL - ZONE_RELOCATE [bug]
- Move Earth - PARTIAL - OBJECT_TERRAIN_MANIP [bug]
- Nightmare (Incubus) - PARTIAL - EFFECT_BRANCH_BY_TARGET_STATE,CONDITION_ENDS_ON_ALLY_ACTION [bug]
- Nondetection - NONE - ILLUSION_INFO
- Noxious Miasma (Adult Green Dragon) - PARTIAL - ACTION_COOLDOWN [bug]
- Noxious Miasma (Ancient Green Dragon) - PARTIAL - ACTION_COOLDOWN [bug]
- Paralyzing Tentacles (Chuul) - PARTIAL - TARGET_FILTER_STATE [bug]
- Pass without Trace - PARTIAL - CHECK_BONUS_FLAT [bug]
- Passwall - NONE - OBJECT_TERRAIN_MANIP
- Phantasmal Force - PARTIAL - ILLUSION_INFO [bug]
- Phantasmal Killer - PARTIAL - none [bug]
- Phantom Steed - PARTIAL - SUMMON_STATBLOCK,MOUNT_RIDE
- Planar Ally - PARTIAL - SUMMON_STATBLOCK [bug]
- Planar Binding - NONE - MIND_CONTROL_COMMAND
- Plane Shift - NONE - EXTRADIM_TELEPORT
- Plant Growth - FULL - none [bug]
- Poison Breath (Adult Green Dragon) - FULL - none
- Poison Breath (Ancient Green Dragon) - FULL - none
- Poison Breath (Green Dragon Wyrmling) - FULL - none
- Poison Breath (Iron Golem) - FULL - none
- Poison Breath (Young Green Dragon) - FULL - none
- Poison Spray - FULL - none
- Poisonous Spittle (Guardian Naga) - FULL - none
- Polymorph - PARTIAL - SHAPE_STATBLOCK
- Possession (Ghost) - PARTIAL - POSSESSION_BODY_SWAP [bug]
- Power Word Heal - FULL - none
- Power Word Kill - FULL - none
- Power Word Stun - PARTIAL - EFFECT_BRANCH_BY_TARGET_STATE [bug]
- Prayer of Healing - PARTIAL - REST_BENEFIT_GRANT
- Prestidigitation - NONE - OOC_UTILITY
- Prismatic Spray - PARTIAL - RANDOM_TABLE_PER_TARGET [bug]
- Prismatic Wall - NONE - BARRIER_ZONE,LAYERED_BARRIER [bug]
- Private Sanctum - NONE - OOC_UTILITY,BARRIER_ZONE
- Produce Flame - PARTIAL - LIGHT_VISION [bug]
- Programmed Illusion - NONE - ILLUSION_INFO,TRAP_TRIGGER
- Project Image - NONE - ILLUSION_INFO
- Protection from Energy - PARTIAL - CHOICE_AT_CAST [bug]
- Protection from Evil and Good - PARTIAL - FLAG_CREATURE_TYPE_FILTER [bug]
- Protection from Poison - PARTIAL - SAVE_ADVANTAGE_VS_CONDITION [bug]
- Pummel (Glabrezu) - PARTIAL - TARGET_FILTER_STATE
- Purify Food and Drink - NONE - OOC_UTILITY
- Quick Grapple (Bugbear Stalker) - PARTIAL - TARGET_FILTER_STATE [bug]
- Radiant Teleport (Solar) - PARTIAL - TELEPORT_THEN_AREA [bug]
- Raise Dead - FULL - none
- Ray of Enfeeblement - PARTIAL - DICE_PENALTY_ON_DAMAGE [bug]
- Ray of Frost - PARTIAL - none [bug]
- Ray of Sickness - FULL - none
- Regenerate - FULL - none
- Reincarnate - PARTIAL - BODY_CHANGE_TABLE
- Remove Curse - PARTIAL - CURSE_MODEL
- Repulsion Breath (Adult Bronze Dragon) - PARTIAL - PUSH_RANGE_LIMIT [bug]
- Repulsion Breath (Ancient Bronze Dragon) - PARTIAL - PUSH_RANGE_LIMIT [bug]
- Repulsion Breath (Bronze Dragon Wyrmling) - PARTIAL - none [bug]
- Repulsion Breath (Young Bronze Dragon) - PARTIAL - PUSH_RANGE_LIMIT [bug]
- Resilient Sphere - PARTIAL - none [bug]
- Resistance - NONE - DAMAGE_REDUCTION_DICE,CHOICE_AT_CAST [bug]
- Resurrection - FULL - none
- Reverse Gravity - PARTIAL - FORCED_MOVEMENT_VERTICAL
- Revivify - FULL - none
- Roar (Lion) - FULL - none
- Rope Trick - NONE - EXTRADIM_SPACE
- Sacred Flame - FULL - none
- Sanctuary - PARTIAL - ATTACK_REDIRECT_SAVE,CONDITION_ENDS_ON_OWN_ACTION
- Scare (Quasit) - FULL - none
- Scorching Ray - FULL - none
- Scorching Sands (Adult Brass Dragon) - PARTIAL - ACTION_COOLDOWN [bug]
- Scorching Sands (Ancient Brass Dragon) - PARTIAL - ACTION_COOLDOWN [bug]
- Scrying - NONE - ILLUSION_INFO
- Searing Smite - PARTIAL - none [bug]
- Secret Chest - NONE - EXTRADIM_SPACE
- See Invisibility - NONE - LIGHT_VISION
- Seeming - NONE - ILLUSION_INFO
- Sending - NONE - ILLUSION_INFO
- Sequester - NONE - EXTRADIM_SPACE,ILLUSION_INFO [bug]
- Shapechange - NONE - SHAPE_STATBLOCK
- Shatter - FULL - none [bug]
- Shield - PARTIAL - REACTION_RETROACTIVE [bug]
- Shield Bash (Gladiator) - PARTIAL - EFFECT_BRANCH_BY_TARGET_STATE
- Shield of Faith - FULL - none
- Shillelagh - PARTIAL - WEAPON_STAT_OVERRIDE [bug]
- Shining Smite - PARTIAL - LIGHT_VISION [bug]
- Shocking Grasp - PARTIAL - OPPORTUNITY_ATTACK_BLOCK
- Silence - FULL - none [bug]
- Silent Image - NONE - ILLUSION_INFO
- Simulacrum - PARTIAL - SUMMON_STATBLOCK
- Sleep - PARTIAL - STAGED_SAVE
- Sleep Breath (Adult Brass Dragon) - PARTIAL - STAGED_SAVE
- Sleep Breath (Ancient Brass Dragon) - PARTIAL - STAGED_SAVE
- Sleep Breath (Brass Dragon Wyrmling) - PARTIAL - STAGED_SAVE
- Sleep Breath (Young Brass Dragon) - PARTIAL - STAGED_SAVE
- Sleet Storm - PARTIAL - CONCENTRATION_BREAK [bug]
- Slow - PARTIAL - ACTION_OR_BONUS_ONLY [bug]
- Sorcerous Burst - PARTIAL - EXPLODING_DICE
- Spare the Dying - NONE - DEATH_STATE
- Speak with Animals - NONE - OOC_UTILITY
- Speak with Dead - NONE - ILLUSION_INFO
- Speak with Plants - NONE - OOC_UTILITY
- Spider Climb - NONE - MOVEMENT_MODE [bug]
- Spike Growth - PARTIAL - MOVE_DAMAGE
- Spirit Guardians - FULL - none
- Spiritual Weapon - FULL - none
- Spores (Vrock) - PARTIAL - none [bug]
- Starry Wisp - PARTIAL - LIGHT_VISION
- Steam Breath (Dragon Turtle) - FULL - none
- Steam Breath (Steam Mephit) - PARTIAL - none [bug]
- Sting (Pseudodragon) - PARTIAL - SAVE_MARGIN_BRANCH
- Stinking Cloud - PARTIAL - none [bug]
- Stone Shape - NONE - OBJECT_TERRAIN_MANIP
- Stoneskin - FULL - none
- Storm of Vengeance - PARTIAL - ZONE_SCHEDULED_MULTI,TEMPLATE_SIZE_CAP
- Stunning Screech (Vrock) - FULL - none
- Suggestion - PARTIAL - MIND_CONTROL_COMMAND
- Summon Dragon - PARTIAL - SUMMON_STATBLOCK,SUMMON_SCALING
- Sunbeam - PARTIAL - ZONE_RELOCATE [bug]
- Sunburst - PARTIAL - none [bug]
- Swallow (Behir) - PARTIAL - ENGULF_SWALLOW,TARGET_FILTER_STATE [bug]
- Swallow (Kraken) - PARTIAL - ENGULF_SWALLOW,TARGET_FILTER_STATE [bug]
- Swallow (Purple Worm) - PARTIAL - ENGULF_SWALLOW,TARGET_FILTER_STATE [bug]
- Swallow (Remorhaz) - PARTIAL - ENGULF_SWALLOW,TARGET_FILTER_STATE [bug]
- Swallow (Tarrasque) - PARTIAL - ENGULF_SWALLOW,TARGET_FILTER_STATE [bug]
- Symbol - NONE - TRAP_TRIGGER
- Telekinesis - PARTIAL - FORCED_MOVEMENT_ARBITRARY,OBJECT_TERRAIN_MANIP
- Telepathic Bond - NONE - ILLUSION_INFO
- Teleport - PARTIAL - EXTRADIM_TELEPORT
- Teleportation Circle - NONE - EXTRADIM_TELEPORT
- Tentacle Slam (Otyugh) - PARTIAL - TARGET_FILTER_STATE
- Thaumaturgy - NONE - OOC_UTILITY
- Thunderclap (Adult Bronze Dragon) - FULL - none
- Thunderclap (Ancient Bronze Dragon) - FULL - none
- Thunderous Bellow (Tarrasque) - PARTIAL - TEMPLATE_SIZE_CAP
- Thunderwave - FULL - none
- Time Stop - PARTIAL - EXTRA_TURNS
- Tiny Hut - NONE - BARRIER_ZONE
- Tongues - NONE - OOC_UTILITY
- Toxic Ink (Kraken) - PARTIAL - ACTION_COOLDOWN
- Trample (Elephant) - PARTIAL - TARGET_FILTER_STATE
- Trample (Gorgon) - PARTIAL - TARGET_FILTER_STATE
- Trample (Mammoth) - PARTIAL - TARGET_FILTER_STATE
- Trampling Charge (Centaur Trooper) - PARTIAL - MOVE_PATH_AREA
- Transport via Plants - NONE - EXTRADIM_TELEPORT
- Tree Stride - PARTIAL - TERRAIN_OBJECT_TARGET
- True Polymorph - NONE - SHAPE_STATBLOCK [bug]
- True Resurrection - FULL - none
- True Seeing - FULL - none
- True Strike - PARTIAL - WEAPON_STAT_OVERRIDE [bug]
- Tsunami - PARTIAL - WALL_OBSTACLE,ZONE_SCHEDULED_MULTI,TEMPLATE_SIZE_CAP
- Unseen Servant - FULL - none
- Unsettling Visage (Doppelganger) - FULL - none
- Vampiric Touch - FULL - none
- Vicious Mockery - PARTIAL - FLAG_CONSUME_DISADVANTAGE [bug]
- Vitriolic Sphere - PARTIAL - none [bug]
- Vortex (Invisible Stalker) - PARTIAL - none [bug]
- Wall of Fire - FULL - none
- Wall of Force - FULL - none [bug]
- Wall of Ice - PARTIAL - WALL_OBSTACLE [bug]
- Wall of Stone - PARTIAL - WALL_HP
- Wall of Thorns - PARTIAL - WALL_OBSTACLE [bug]
- Warding Bond - PARTIAL - DAMAGE_LINK [bug]
- Water Breathing - NONE - OOC_UTILITY
- Water Walk - NONE - OOC_UTILITY
- Web - PARTIAL - ENVIRONMENT_INTERACTION [bug]
- Web (Giant Spider) - PARTIAL - BREAKABLE_RESTRAINT
- Web Strand (Ettercap) - PARTIAL - BREAKABLE_RESTRAINT,TARGET_FILTER_STATE
- Weight of Years (Sphinx of Lore) - PARTIAL - ACTION_COOLDOWN
- Weight of Years (Sphinx of Valor) - PARTIAL - ACTION_COOLDOWN
- Weird - PARTIAL - none [bug]
- Whelm (Water Elemental) - PARTIAL - ENGULF_SWALLOW [bug]
- Whirlwind (Air Elemental) - PARTIAL - none [bug]
- Wind Walk - NONE - MOVEMENT_MODE
- Wind Wall - PARTIAL - WALL_OBSTACLE,PROJECTILE_BLOCK [bug]
- Wish - PARTIAL - OOC_UTILITY
- Word of Recall - NONE - EXTRADIM_TELEPORT
- Zone of Truth - NONE - OOC_UTILITY
