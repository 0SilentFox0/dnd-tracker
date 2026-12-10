# P13 fix wave report

## Review findings
1. Djinni carry: `tagCastCarried` (zone-carry.ts) called from `finalizeCast` tags effects the cast just applied to targets when the created zone has `move.carry`; integration test `cast-zone-carry.test.ts` (cast, drift, positions). Finding 10 done too: `zone-schedule.ts` skips carried bearers in the shift's onEnter pass.
2. srd-5.2 regenerated with `pnpm srd:build`; uk overlay synced (orphans removed, 13 missing and 3 stale keys added); `pnpm template validate` srd-5.2 / grim-d100 / heroes-homm: 0 errors. Grim spells.json already carried D4/D5 data (hand-maintained); the validator rejected it, so: variant choice allowed on enemy area, `mark` effect allowed, Elemental Exhale description cut to 200 chars (en + uk), Huntmaster Trail uk ability name added. Reverse Gravity label shortened to 40 chars.
3. animate-objects data matches SRD 5.2 (AC 15, HP 10/20/40, speed 30, immunities, Slam values); verdict reason reworded to the real simplifications.
4. Dry-run: late bursts skipped when a teleport is present. 5. `fromSpell` also for abilities whose key starts with `spell:` (zone triggers, spell grants). 6. quality codec matches by position first (`parse(token, previous, index)`). 7. private helper renamed `freezeRolledSpellBonus`. 8. `source` dropped from `BuildCastStateInput`. 9. sustain mutation guarded by `isCanonDispel`. 11. breakFree crit uses `critThresholdOf`.
5 (fury). Test bug: attacker's SB 3 was added to the damage; test now zeroes the attacker's SB. Implementation was correct.

## Further real bugs found by test:changed (not in the review)
- wall-of-ice remnant trigger had no `saveHalf`, so a passed save dealt nothing; added.
- `moveToAimEnd` split cell keys on ',' (keys are "x:y"), so the caster never moved; now `parseCellKey`.
- Test-only fixes: break-free (legacy web effect carried no disadvantage flag), sustain-zone (canon rules, round 2), freeze-spell-roll expectation, wall-remnant (concentration tag, dc), animate-objects schema test (duration sentinel), p5-grim formula list, SRD catalog sizes 9405, `spell_mod` in variable lists, castSl label en/uk, describe-golden snapshot.

## Verification
tsc clean. Budget tests failing (not touched): OpenAPI 241980 vs 241100 (3 tests), tool-schemas 31829 vs 31750, scope-size ratchets (uk KB): campaign base 18.51/18.5, battles 105.25/105.1, dm routes ~83.3-90.5 (about +0.2 each), wfrp abilityDisplay 7.76/7.55, wfrp battle 9.86/9.78, characterSheet 11.16/11.1.
Coverage: SRD monster actions 158/1, SRD spells 281/42/0/17, feats 20/0/1, Grim spells 192/18/8/34, Grim talents 210/4/3/28, HOMM spells 55/55, skills 120/120.
