# Fix wave 11b-2

- I1: targetGate only for named picks (ally/enemy) in spell-mutation; test: area spell hits an invisible enemy, named pick refused (spell-mutation-wfrp-p11b2.test.ts).
- I2: failed gate writes `gateFailed` in the WFRP slot (targetGate returns log + participants), refused with wfrpErrors.gateFailed until turn end (wfrpEndTurnState); test: second cast refused with no roll.
- I3: martyr always returns redirectTo (mitigate.ts, spell-damage.ts); hit.ts applies afterHit to guardian; soak.ts applySoakAfterHit targets the guardian; test: crit on fully soaked blow lands on the caster.
- I4: wfrpSlay calls settleStatusChange (exported via kit), rules threaded. Note: WFRP onZeroHp is a no-op for DEAD and summon cleanup is the generic post-mutation dismissExpiredSummons, so the test checks the kill is settled and summons dismissed; it would not have failed before.
- I5: `targeting.filter.downed` (primitives.ts) read by picked.ts sideError; mercy-stroke row uses it; mutation-level test with an UNCONSCIOUS foe at 0.
- I6: barrierCrossingTest runs before onMoveEnd (settle-walk.ts), stops on the last standable cell before the line, hooks get truncated path/cost; tests in barrier-crossing.
- I7: zone-missile ignores zones the shooter stands in; tests inside/outside.
- I8: bone-binding count `(wpb+sl)*(1+floor(sl/2))` (zombie/skeleton choice not done).
- I9: corrosive blood subtracts victim TB; test updated.
- M1 exact SL test; M3 validator rejects sl in maxTargets (+test); M4 keys cleared; M5 checks moved to spells-grants.ts/spells-zone.ts (spells.ts 914 -> 889); M8 read-only cast label; M11 "note" wording. M10 not done (no summon-placed hook). M2, M6, M7, M9, M12, M13 left.
- tsc 10 errors fixed (casts / optional arrays).
