# Tasks 3-4 report

One commit 0d9574b9b for both tasks (the A and B edits interleave in spells.ts / spells-utility.ts / spells-riders.ts, so they could not be split without git add -p).
Tests: scripts/srd/__tests__ (50 files, 602 tests) and test:related on the 3 override files + new test (8 files, 293) pass. New test: scripts/srd/__tests__/spell-overrides-p11d-ab.test.ts.

## Group A (data)
- DIVINATION_TARGETED exported from spells-utility.ts (11 creature-targeting/divination slugs); used by nondetection (8h = 4800), mind-blank (+ conditionImmunity charmed+charm, riders row), sequester (riders row, mark/note removed).
- narrative -> utility: disguise-self (1h), seeming (8h), hallucinatory-terrain (1d + askDm), mirage-arcane (10d + askDm), arcanists-magic-aura (1d + askDm). alter-self: Change Appearance is now a chooseOne option.
- project-image: aim 600 ft, summonInline Projected Image hp 1 attacks [], grantCast move 60 (wrong "500 feet" note removed). mislead: mark/note removed, summonInline Illusory Double hp null, grantCast move 60, durations fixed from 1 min to 1 h (canon).
- planar-binding: enemy 60, creatureTypes celestial/elemental/fey/fiend, CHA save, charm 14400. thaumaturgy: utility chooseOne [checkAdvantage intimidation 1 min, note]. speak-with-plants: emanation 30, zone difficult 100 rounds (no longer executionMode utility).
- illusions: minor-illusion cube 5/30 ft blocksSight 10 r; silent-image cube 15/60 move 60 action 100 r; major-image cube 20/120 move 120; programmed-illusion cube 30/120 hidden zone + onEnter note, 14400 r. magic-jar: incapacitated + grantCast Possess (humanoid, 100 ft, CHA save, charm). dream: range 600, 3d6 psychic + note. antipathysympathy: anchoredZone 60, onEnter WIS save -> frightened. modify-memory (new key): charmed+incapacitated breakOnDamage, spellCast-target endEffect grant, saveModeIf actorIsEnemy -> advantage. enthrall: modifyStat checkBonus perception -10 (replaced checkDisadvantage flag in the utility row).
- bugs: dominate x3 no saveEnds, + applyCondition charmed + charm{affectsHeroes}, saveModeIf actorIsEnemy advantage (FIGHTING_ADVANTAGE_SAVE); suggestion (new key, 8h) and mass-suggestion breakOnDamage + sourceSide; phantasmal-force enemy 60, NO_DAMAGE; irresistible-dance + speed -100%, disadvantage, saveDisadvantage dex, advantageForAttackers; hypnotic-pattern endsOn allyHelp.
- illusory-script, sending, telepathic-bond left as narrative (NARR verdict in T15).

## Group B (data)
- narrative/note-only -> utility: creation, fabricate (askDm), magnificent-mansion (24h + askDm), rope-trick (1h + askDm), secret-chest (askDm), guards-and-wards (24h + askDm), create-food-and-water, elementalism, mending, create-or-destroy-water (utility()), arcane-lock, knock, stone-shape (askDm), contingency (10d + askDm), passwall (1h + askDm), move-earth (aim 120 + askDm, no instant cells).
- forbiddance: cube 200, 14400 r, onEnter + onTurnEnd with 6 tags, 5d10 radiant. prismatic-wall (new key): line 90/60, blocksSight, side enemies, onEnter DEX half 12d6 fire. wind-wall: createTerrain/blocksFire removed, zone blocksMissiles [ammunition, thrown]. tsunami onEnter saveHalf. alarm zone side enemies. dancing-lights: circle 10 dim light zone, move 60 bonusAction, range 120. divine-word: area enemy 20 range 30 + when targetCreatureType C/E/F/F -> leaveMap banish 14400. jump: 2014 note removed. reverse-gravity: dice 1 d6 fixedDice, inputDice (max 10), dealDamage spellRoll, immobilized, grant effectExpired -> 10d6 fall.

## Deviations / concerns
- animate-dead +2/level NOT done: summonInline only has upcastEvery (+1 per N levels); +2 needs a new field (e.g. upcastCount). Unchanged (+1).
- animate-objects 5.2 stats NOT done: the Animated Object stat block is not in the repo canon (spells.json has only the spell text); inventing numbers is unsafe. Needs the 5.2 stat block from the owner/T15.
- feather-fall: spec says "utility(), mark 1 min", but the utility test allows no mark; used utility + sheet(1,'minute') (mark dropped).
- enthrall: spec says "side all"; area targeting has no all-side, kept area enemy 20/60.
- reverse-gravity fall-back damage is a fixed 10d6 (spellRoll inside effectExpired grants is unverified).
- spells.ts is still-merged-by-slug: BASE 'srd-2024_mind-blank' (spells.ts) is shadowed by the riders row (left untouched).
- Not run: srd:build, snapshots (spells-derive.json) and data/templates untouched; T15 regenerates.
