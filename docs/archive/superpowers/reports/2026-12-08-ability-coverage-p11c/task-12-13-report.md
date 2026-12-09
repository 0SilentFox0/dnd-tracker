# Tasks 12 + 13 (p11c2)

STATUS: DONE_WITH_CONCERNS

Task 12 ONCE-1: commit 64bd76277 (feat(p11c2): once-per-session talent powers)
Task 13 RES-1 + DARK-1: commit 72cad51c2 (feat(p11c2): luck talent and darkness penalty)

Tests (point runs, all green except independent d12-columns): session-power.test.ts (7), condition-test-mutation.test.ts (13, +3 power cases), luck-darkness.test.ts (8), ConditionTestPanel (+1), wfrp-pack, real-data, i18n-real, i18n-convert, openapi x3, describe-golden (-u), test:related on keys/char-stats/talent-stats/light (16443 pass, only d12-columns failing).

Data rows: focused-mind (ignoreNegatives), hardened-against-poison/plague/cold (autoPass on endurance + resistPoison/resistDisease/cold), fortune-s-favour (wfrpFortuneMax add 1), deep-sight/twilight-eyes (descriptions rewritten, mechanics = DARK-1 via existing darkvision sense). uk dictionary: focused-mind and fortune-s-favour ability names, deep-sight/twilight-eyes descriptions.

Concerns:
- OpenAPI cap 228_600 -> 228_700 (measured 228_627) in T12, -> 229_000 (measured 228_946) in T13. scope-size not touched.
- At 64bd76277 describe-fixtures lacks the new kinds (describe-fixtures/golden red); fixed in 72cad51c2.
- Core seam widened: SheetTestResult.resourcesAfter is Record<string, number | string[]>. sight.ts exports hasLightData.
- Power spend on the sheet blocks during an active battle, but there is no under-lock stale check (poolValue is numeric): a truly concurrent double use could slip through.
- Hardened-against-plague: power is usable on the sheet (situation resistDisease); there is no in-app disease test, so no battle/downtime hook.
- tsc not run (repo-wide forbidden); eslint clean on touched files.
