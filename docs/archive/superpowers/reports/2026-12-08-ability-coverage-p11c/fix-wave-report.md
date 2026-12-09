# 11c-2 fix wave (886212b0b)

STATUS: DONE_WITH_CONCERNS

Fixed
- C1: sessionUsed stored as record `{key:1}` (passes the core resources schema); `sessionUsedOf` also reads legacy string[]; `wfrpPersistSessionUsed` and the sheet roll write the record. Roll handler: stale check compares stored values by JSON (arrays/records too) and `mergeResourcesAfter` (lib/utils/characters/resources/merge-after.ts) merges record keys into the locked row, so concurrent writers keep entries. Core `resourcesAfter` type narrowed to number | Record (m12). Tests: readResources round trip, stored row -> participant -> 409 -> session reset, locked merge.
- I1: kit re-exports isAdjacentOnMap, cellFeetOf, cellKey, gridOf, cellsOf, isOnMap, lightAt, hasLightData, hasSenseOf, sightEnvOf; light.ts, drilled.ts, talent-action-mutation.ts use the kit. system-core-imports test green, exempt list unchanged. cycles: 0 SCC.
- m5: distract range uses kit feetBetween (footprint/hex aware); no map = in range (kit semantics), trade-distract test now supplies a map.
- m2: useKnownSpells passes bought to allocatePicks.
- m7: leaveInFighting moved to drilled-momentum.ts.
- m9: eslint --fix on touched files (end-test.ts, sheet-test/extra.ts, session-power.ts included).

Not done
- I2 untouched (no scope-size trimming, no budgets raised).
- m1, m3, m4, m6, m10, m11 left. m8 left: needs a new i18n key (grows scope-size); suggest owner decision.
- tsc not run (forbidden); the controller gate must run it.

Tests: systems/wfrp (all), lib/utils/characters, lib/server/characters, lib/utils/battle/__tests__, system-core-imports, system-contract: pass except pre-existing d12-columns snapshots (4).

## Second pass
sessionUsed got its own schema entry (keys up to 300 chars, values 0..1), pending caps untouched. sameStored treats missing as 0. Tests use cuid-length keys end to end (readResources, 409, session reset). Prettier/eslint on session-power.test.ts.
