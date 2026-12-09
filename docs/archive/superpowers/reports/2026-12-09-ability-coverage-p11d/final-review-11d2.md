# 11d-2 final review (worktree dnd-tracker-p11d, `377a15dac..6a2b437d1`, T16–T23)

This is a read-only review. I did not run tests. I re-ran `pnpm content:coverage --template srd-5.2` and it confirms **spells 275/49/0/16** and **feats 20/0/1**. Known-red budgets (toolResultChars, 4 uk scope-size) are not counted as defects. Avoidable growth is noted in M8.

**Counts:** Critical 0 · Important 4 · Minor 12

Checks that passed:
- **ILL-1 byte-identity.** A viewer with no study and no truesight gets `seeThrough = NONE`, so `opaqueCells`/`sightBlockingCells` are unchanged. The per-viewer union in `fog-view` equals the old multi-source `visibleFromMany`, and maps without illusions take the old branch.
- **Ratchets only shrink:** file-size, type-escapes. `as unknown as` is new only in tests and in one data cast.
- **i18n:** en/uk key parity holds in all 10 touched namespaces.
- **Fields absent → same behaviour:** `endsOn`, `saveEnds.when/by`, `dot.tick`, `fall`, `blocksTeleport/blocksSpells`, `steer`. The new grant `failed` filter only touches Confusion/Slow (onSuccess none, already skipped) and Phantasmal Killer (intended).
- **Generic core vocabulary** (but see M8): `saveAgain`/`study` live in `systems/d20`, and core only gets reason keys and the `map` result slot.

---

## Important

### I1. Wind wall (D20-MISSILE) stops almost no SRD monster missile; the FULL verdict is overstated
- **Where:** `systems/d20/rules/attack/missile.ts:7-14`. A shot is a missile only when `attackKindOf(attack.type) === RANGED` and it has a trait `ammunition|thrown` or a `properties` text containing one of those words.
- **Evidence:** in `data/templates/srd-5.2/units.json`, **0 of 47** `type: 'ranged'` statblock attacks carry `traits` or `properties`. Bandit/Assassin Light Crossbow, Centaur Longbow and Frost Giant Great Bow all have neither. Thrown weapons such as the Bugbear Stalker Javelin are stored as `type: 'melee'` with `traits: ['thrown']`, so a javelin thrown at range is not stopped either.
- **Failure:** a bandit shoots a light crossbow at a PC behind a wind wall and the attack resolves normally. Only PC weapons with item properties are deflected. Canon core: "Arrows, bolts, and other ordinary projectiles … miss automatically".
- **Fix:**
  - Treat a ranged weapon attack as `ammunition` by default. Exceptions: a spell attack, or a `thrown` trait, which makes it `thrown`.
  - Detect thrown-at-range use (melee attack with the `thrown` trait, target beyond reach).
  - Add a test with a trait-less statblock `Longbow`.
  - Otherwise keep `wind-wall` PARTIAL.

### I2. Dream: the rest denial cannot be reached in play; the FULL verdict (REST_DENIAL removed) is not true
- **Where:** `scripts/srd/overrides/spells.ts:2501-2518` gives dream `{kind:'flag', flag:'noRestBenefit'}` as a battle flag. Only `lib/server/characters/core/rest-handler.ts:113-127` reads it, and only from `characters.sheetEffects` (`lib/utils/characters/sheet-effects/rest-denial.ts`). No path writes the flag to the sheet: there is no battle→sheet write-back (the T17 report says so), and dream carries no `sheetEffect` effect, so the utility cast does not write it either.
- **Failure:** cast dream, then the party takes a long rest. The target restores everything. The denial only works if the DM hand-adds a sheet effect with that modifier.
- **Fix:** add `sheet(8,'hour',[{kind:'flag',flag:'noRestBenefit'}])`, or an equivalent `sheetEffect`, to dream so the out-of-battle cast persists it. Then add a test from the cast through to a denied rest. Otherwise keep dream PARTIAL with REST_DENIAL.

### I3. Study leaks hidden illusion zones (programmed-illusion) to players
- **Where:** `systems/d20/rules/actions/study.ts:33-43`. `studiableZones` filters `zone.illusion && !seenThroughBy` but not `zone.hidden`. Programmed-illusion is `hidden: true, illusion: …` (`scripts/srd/overrides/spells-utility.ts:1950`).
- **Path:** the server validator (`availability.ts`) and the handler (`run/handlers.ts` study loop) use the full map. Clients get `withoutHiddenZones` (`lib/utils/battle/spell/hidden-zones.ts`).
- **Failure:** a silent image and a hidden programmed illusion are both within 60 ft of a PC who uses Study. The public battle log then shows "🔍 «Programmed Illusion»: Investigation 12 vs DC 15 …", which reveals that the hidden zone exists and names its spell. Calling the API directly makes Study "available" with only the hidden zone in range.
- **Fix:** in `studiableZones`, skip `zone.hidden` (it is revealed by `revealOnTrigger`/contact first). Add a test with a hidden illusion zone in range.

### I4. Fog of war: an ally's Study unhides cells even when ally vision sharing is off (ILL-1 focus #6)
- **Where:** `lib/utils/battle/fog/fog-view.ts:79-90` always calls `illusoryCellsFor(..., { bySide: true })`. Without `shareAllies`, `viewers` holds only the player's own creatures, but see-through still counts any studier on the side.
- **Failure:** shareAllies is off. Ally B studies a silent-image wall, and player A's own character has not. A's fog now shows the cells behind the wall. Canon says only the creature that discerns the illusion sees through it. The engine agrees: `sightBlocked`, `wallsAllowSight` and `sightedTargets` are per viewer. So A's map shows targets that A's attacks and spells treat as unseen.
- **Fix:** pass `bySide: shareAllies` (or drop `bySide`). Add a fog test with shareAllies off and on.

---

## Minor

- **M1. Indifference is not enforced everywhere.** Opportunity attacks only exclude charmers (`systems/opportunity/rules/opportunity.ts:55`), so an indifferent creature still gets OA offers against the source's side. d20 grapple/shove skip the check too. Fix: add `indifferentTowardIds` next to the charmed checks.
- **M2. The calm-emotions immunity buff shows a raw id.** `lib/utils/battle/spell/cast/suppress-conditions.ts:38` sets `name: spellId`. `effectName` shows `srd-2024_calm-emotions`, or a cuid in campaign copies, in effect chips and logs. Fix: pass the spell name/label.
- **M3. `sourceTurnStart` is tied to "studiable".**
  - Every dot with `tick: 'sourceTurnStart'` gets `studyDc` (`lib/utils/abilities/registry/effects/hp-dot.ts:114-115`).
  - Study removes any such dot (`systems/d20/rules/actions/study.ts:47-50`).
  - `DOT_TICKS` is exposed in the ability editor. So a homebrew or monster dot on the source's turn becomes dispellable by Investigation, at DC `spellSaveDc` of a possibly non-caster.
  - Fix: add an explicit opt-in (e.g. `dot.study: true`, or a `phantasm` flag) and set `studyDc` only then.
- **M4. `teleportTo` can lose ward-save uses.** `lib/utils/battle/spell/cast/move-self.ts:163-185`: when the zone save succeeds, `ward.participants` (with `applyRollUses`) is dropped, and the move is built from the old `participants`/`mover`. Bardic and luck spends on that save are not recorded. The passenger's own ward is not checked either. Fix: continue from `ward.participants`.
- **M5. A push-teleport's ward checks the aim, not the landing.** `lib/utils/abilities/registry/effects/push.ts:88-96` tests `ctx.aim ?? eventCell`, but `forceMove` may land elsewhere. Fix: compute the landing first, then gate.
- **M6. Fear without a map never rolls its save.** `systems/d20/rules/saves/save-ends.ts:280-292`: `seesFrightSource(null, …)` is true, so `when:'noSightOfSource'` waits forever in theatre-of-mind battles (before T16 it rolled each turn). Fix: when the map is null, treat the gate as open.
- **M7. Study ignores line of sight.** `studiableZones` is purely range-based: an illusion behind a wall within 60 ft is studiable. Fix: add a `wallsAllowSight`-style check from the actor to a zone cell.
- **M8. Avoidable schema growth and core vocabulary.**
  - `seenThroughBy` is runtime state, yet it is in the authoring schema (`lib/utils/spells/model/zone-illusion-schema.ts:5`). It is spread into every zone schema use and so counts against the known-red `toolResultChars`/OpenAPI. Authors and AI can also pre-seed it. Move it to `SpellZoneRuntime` only.
  - `illusion: { study: 'investigation' }` puts a d20 skill literal in the core zone schema, and d20 ignores the value anyway (it hardcodes investigation). Make it `illusion: true`, or a system-neutral key.
- **M9. Hard-coded 5 ft cells for truesight.** `illusoryCellsFor` defaults `cellFeet = 5` (`lib/utils/battle/vision/illusion.ts:42`). `fog-view`, `sightBlocked`, `wallsAllowSight` and `sightedTargets` never pass `cellFeetOf(rules)`, so truesight range is wrong on non-5-ft grids. Fix: pass cellFeet.
- **M10. The d20 missile log hardcodes "wall of wind".** `messages/{en,uk}/battleD20.json` `missileBlocked` names wind wall. Any other `blocksMissiles` zone in d20 would print the wrong spell. Fix: add a `{spell}` placeholder fed from the blocking zone.
- **M11. Steering is loose against canon.** `steerZone` (`lib/utils/battle/spell/zone-move.ts:144-183`) takes any direction, not only "away from you". The heading applies at the next caster turn-start drift, one turn late. The zone is also listed under bonus-action movables (`movable-zones.ts:20-22`), but steering spends no bonus action. Fix: if it is acceptable, document it; otherwise steer at turn start.
- **M12. Verdict nits (FULL kept, worth a note key or a fix).**
  - arcanists-magic-aura offers 11 of 14 types.
  - mind-spike's "can't hide from you" is not modelled, and the caster's spell-targeting `canSee` ignores `revealed.to`.
  - phantasmal-force damage ignores the target's position relative to the phantasm.
  - With an onTurnEnd tick and Study, the core is played, so these are borderline acceptable. I1 and I2 are not.

---

## Concern triage (implementer reports)

| Concern | Verdict |
|---|---|
| T16/T17 Eyebite: a retargeted Panicked has no flee grant | tail (documented) |
| T16/T17 mind-spike: hide not modelled | tail, M12 |
| T16/T17 noRestBenefit: no battle→sheet write-back | **must-fix or downgrade dream**, I2 |
| T16/T17 Arcanist Mask 11/14 | tail, M12 |
| T16/T17 no editor UI for saveEnds when/by, endsMinFeet | tail |
| T18 A-INDIFF: ally-harm end ignores line of sight; side-wide scope | tail (acceptable approximation) |
| T18 animate-objects stat block unverified; PARTIAL kept | honest, OK |
| T18 grant book badge shows 'action' for a movement-cost grant | tail (UI) |
| T19 D20-MISSILE detection needs ammunition/thrown | **must-fix or downgrade wind-wall**, I1 |
| T19 private-sanctum fixed 30 ft | tail |
| T19 the statblock ratchet red at T18 alone, fixed in T19 | OK at branch tip |
| T20 no zone-editor UI for gas/burnsOn/steer/illusion | tail |
| T20 steer heading is a sign vector | tail, M11 |
| T21 contact only on walk-in; a remote sensor ignores illusions | tail |
| T21 fog per side | **must-fix**, I4 |
| T21 Study with no zone picker, one roll per zone | tail; but see I3 (hidden) and M7 |
| T22 phantasmal-force position ignored | tail, M12 |
| T23 metric −6 vs plan (11d-1 carry-over −5, animate-objects −1) | honest; verified 275/49/0/16 |
| Budgets (toolResultChars 31_458, uk scope-size ×4) | owner-pending; part of the growth is avoidable, see M8 |
