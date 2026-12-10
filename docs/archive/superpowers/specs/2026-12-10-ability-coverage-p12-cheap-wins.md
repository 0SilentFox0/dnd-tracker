# Ability coverage P12 — cheap wins (spec)

Recount (code-verified, 2026-12-10): `docs/superpowers/research/2026-12-10-p12-recount/{monsters,srd-spells-homm,grim-spells}.md`.
Verdicts: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (hand-set, every FULL needs an edit there).

## Baseline → target

| Set | Now (F/P/N/NARR) | Target |
|---|---|---|
| SRD monster actions | 132/27/0/0 (83.0 %) | ≈154/5 (≈96.9 %) |
| SRD spells | 274/50/0/16 (84.6 %) | ≈281/43/0/16 (≈86.7 %) |
| HOMM skills | 116/2/2 | 120/0/0 |
| Grim spells | 180/30/8/34 (82.6 %) | 188/22/8/34 (86.2 %) |

## Recount corrections vs the original row list

- mummy/ghost fear: flee + out-of-sight save is NOT in 5.2 text → verdict only. Nalfeshnee: `breakOnDamage` + `endsOn:['outOfSight']`.
- dominate-mind: dropping `saveEnds` kills repeat-save-on-damage (`end-effects.ts:80`) → new `saveEnds.when:'trigger'`. The same gap makes Dominate person/beast/monster overstated FULL → fixed by the same primitive.
- vortex: `disable_spell_casting` is dishonest (not linked to grapple, blocks non-verbal) → `spellFailure.verbalOnly` linked to grappled; also fixes Silence (overstated).
- dretch: keep standard `poisoned` + linked grant (custom key would lose poison immunity).
- swallow/engulf: swallowed creatures also lack Blinded/Restrained (overstated FULL for engulf ×2).
- dream: rest flag is read only from `sheetEffects` → utility-only spell.
- double-shot bug confirmed: `bake.ts:52-57` bakes +1 into `combatStats.maxTargets`, `max-targets.ts:31` prefers `attack.maxTargets`.
- Extra bug: inline summons have speed 0 (`inline-summon.ts:49,69`), 24 SRD rows affected.

## Decisions (defaults — owner confirms or overrides)

Monsters
1. Dominate Mind: full control (side swap like Dominate Person), side restored when charmed is removed mid-turn.
2. Harpy: action/bonus/reaction blocks instead of real Incapacitated → FULL.
3. REGURGITATE (M) and breakable restraint (M) are IN P12 (they were in the owner's list B).
4. Erinyes rope: RAW AC 20 / HP 90 via breakable restraint + `endsOn:'sourceDown'`.
5. Kraken fling: FULL, landing on an occupied cell shifts to the nearest free cell (note).
6. Overstated FULLs (dominate ×3, silence, engulf ×2) fixed in P12 by the same primitives; chuul gets one combined save if trivial, else note.

SRD spells
7. Dream → utility, `askDm` save + 3d6 note.
8. Animate Dead +2/level, no cap (13 at slot 9 is RAW); add optional `speed` to inline summons.
9. Enthrall: option (b) `when not actorIsEnemy` (data only).
10. Conjure Celestial: `upcastDice` on zone-trigger damage/heal (clean variant).
11. Prismatic Spray violet: permanent banish via `tally.onFail leaveMap:'banish'`.
12. Deferred: wall-of-ice, reverse-gravity, animate-objects.

HOMM
13. Compensation: all schools, single-target enemy spells circle 1–3, `castSpellOnHit.chance` = 25 %.
14. Chosen Elemental: spell `summon-chosen-elemental` with `chooseOne` over 4 summons (choice per cast).
15. Personal Zehir: honest reword (DM adds spells by hand), no `unlockSchools`.
16. Double Shot: ranged-only bonus not baked; sheet "max targets" stops showing it (shown per attack instead).

Grim
17. Cold Verdict: caster picks "backfire" at cast (choice), `wfrpBackfire`.
18. Hearth Cheer: psychology block across the whole battle; out-of-combat sheet cast dropped.
19. Temper Bands: one extra quality at SL ≥ 3; no flaw removal.
20. Dark Door: enemies adjacent at departure get Surprised (no Engaged journal).
21. Cleansing Burn: stays PARTIAL (sustain mechanic deferred); fix zone side `all`.
22. Draw the Poison: S fix (disease count in snapshot, cost only when a disease is cured).
23. Deferred with key renames only: elemental-exhale (`CAST_VARIANT`), pack-frenzy (`FRENZY_FURY`), huntmaster-trail.

## New primitives (all optional fields, schema-backward-compatible)

Core/d20: `saveEnds.when:'trigger'`; `charm.linkedToCondition` + side restore on removal; `spellFailure.verbalOnly`; `leaveMap.regurgitate {damage, dc, feet}` + per-turn host damage counter, `leaveMap.dot.tick`, `leaveMap.conditions`, `leaveMap.maxHeld`; `applyCondition.breakable {ac, hp, vulnerable?, immune?}` + `breakFree` action; `endsOn:'sourceDown'`; `dot.endCheck {skill, dc}` + stanch action; `summonInline.upcastCount`, `summonInline.speed`; zone-trigger `upcastDice`; `tally.onFail += {leaveMap:'banish'}`; `castSpellOnHit.chance`; `teleportSelf.departCondition`.
WFRP: `wfrpBackfire {damage, plusSl?}`; `QualityRef.minSl`; snapshot `stats.diseases` (+ `snapshotHash`); validator allows map effects on native rows; `lock` on timed blinded.

## Out of scope

Doors/objects, equipment in battle, mounts, possession, stored spells, Fortune pool, wild-shape, extended/disease tests, djinni whirlwind, wight life-drain, ghost possession, solar teleport, centaur trample, the three deferred SRD spells, three deferred Grim spells.
