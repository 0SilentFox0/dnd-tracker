# 11c-2 re-review (fe2ee7a28..886212b0b)

- C1: NOT ADDRESSED for real data. The record shape passes the core catchall only when every key is <= 30 chars: `PendingSchema = z.record(z.string().max(30), ...)` (lib/utils/characters/resources/schema.ts:29-30). The stored key is `abilityKey` = `${source.type}:${source.id}:${abilityId}` (lib/utils/abilities/build/resolve.ts:10). `source.id` is a cuid (25 chars; prisma/schema/systems/*.prisma `@default(cuid())`), so e.g. `feat:<25>:a0` is 33 chars and `talent:...` is longer. One over-long key fails the whole `sessionUsed` value, and `readResources` drops it (the per-key fallback in schema.ts:62-72 drops the entire field). Every reader and writer path is then stripped as before. The new tests use `KEY = 'skill:s1:a0'` (11 chars), so they cannot see it. The mechanics are otherwise sound:
  - Writers: roll-handler, `wfrpPersistSessionUsed`, `onSession`.
  - Legacy `string[]`: `sessionUsedOf` reads it only when it is given the raw row. After `readResources` it is already gone (no regression, but the "legacy compat" is mostly moot).
  - Merge-under-lock: `mergeResourcesAfter` is correct. It spreads `now`, so other resources survive, record keys are merged, and numbers are replaced. `sameStored` makes the stale check cover arrays and records.
  - Fix needed: store a short stable key (hash/index), or an array of short keys, or widen the key max for `sessionUsed`. Add a test with a real cuid-length key through `readResources`.
- I1: ADDRESSED. `light.ts`, `drilled.ts` and `talent-action-mutation.ts` now import only from `@/lib/utils/battle/kit`, and the kit re-exports all 10 helpers (kit/index.ts). Exempt list unchanged per the report. I did not run the test, as instructed.
- m2: ADDRESSED (useKnownSpells.ts:84, `bought` passed to `allocatePicks`).
- m5: ADDRESSED. Kit `feetBetween(actor, target, map, rules)`; `null` is treated as in range. Minor note: with no map the range gate is now skipped, a behaviour change that the test works around by supplying a map.
- m7: ADDRESSED. `leaveInFighting` lives in drilled-momentum.ts and momentum-mutation.ts imports it from there. `talent-action-mutation.ts` no longer exports it.
- m9: ADDRESSED in the committed files per the report. Not verified by eslint. Note that the new session-power.test.ts lines (`import { wfrpFromStored, wfrpPersistSessionUsed } from ...`, and the long `expect` lines) look unformatted, which is test-only.
- m12: ADDRESSED. The core `resourcesAfter` type is narrowed to `number | Record<string, number>` (types.ts:70).

## New breakage in the fix diff
- Critical: the C1 key-length problem above. It means the headline bug (once-per-session power unlimited across sheet and battles) persists with real cuid-based keys.
- Minor: `sameStored(now[pool], before[pool])` replaces `poolValue`, so a missing pool vs an explicit 0 is now treated as stale (before it was likely equal). Only matters if a stored row mixes the two.

## Out-of-scope
- I2 (size budgets) was left for the owner, as stated. m8 was left (needs an i18n key).
