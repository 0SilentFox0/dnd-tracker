# 11d-2 re-review + simplify
Re-review: I1 ADDRESSED (spell attacks do not reach resolveAttack, only weapon attacks; non-physical ranged and non-d20 untouched; thrown melee only blocked at range). I3 ADDRESSED. I4 ADDRESSED (non-illusion battles: illusoryCellsFor returns NONE early, unchanged). M6 ADDRESSED (null map rolls every turn end). I2 dream PARTIAL + REST_DENIAL consistent.
Simplify: 1 cleanup (study.ts terrain hoist). Modules reviewed, no dead exports, no safe de-dup (zone cell scans differ in shape); comments are one-line why.
Residual: missile PHYSICAL damage list is local (no shared constant found); M2-M5, M7-M12 remain tails.
Tests: illusion, missile-wall, sight-action-save-ends 25 passed; pnpm cycles 0 SCC.
