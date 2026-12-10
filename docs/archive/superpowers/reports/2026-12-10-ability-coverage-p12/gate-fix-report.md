# Gate fix report (commit 40be5bde3)

tsc clean, `pnpm cycles` 0 SCC, eslint clean on touched files, 3 lint import-sort errors fixed (effects/index.ts, effects-state.ts, stanch.ts). All previously failing files re-run green (77 files / 625 tests) except budget tests below.

## Architecture ratchets (fixed in code)
- client-imports (battle/attack) + client-entry-imports "battle/profile no zod": `LEAVE_MAP_CONDITIONS` lived in schema/leave-map.ts (zod) and was imported by registry/effects/leave-map-fields.ts. Moved to schema/kinds.ts.
- grid-calls: ally-next-to-target.ts used `isAdjacent(..., 'square')`. Now `gridOf(map)` with `map` passed through the condition ctx. grid-square-only.json entry for registry/conditions.ts removed (shrink-only, now stale).
- system-core-imports: break-free.ts, self-or-ally.ts, save-ends.ts imported deep core paths. Added `effectiveAttack`, `isAdjacentInPlay`, `canInteract`, `upsertTimedEffect` to battle kit; systems import from kit.
- system-literals (rules.conditions): leave-map.ts read `ctx.rules.conditions.exhaustion`; blinded/restrained never use it, now literal '2014'.
- file-size: stale exempt entry effects.ts 634 -> 632 (shrink).

## Tests/data encoding old behaviour or bugs
- CoreActionsDialog (2): "Вирватися" regex also matched new "Вирватися з пут"; exact-ish regex.
- p11d dominate: now expects saveEnds when:'trigger'. p12-d2 dominate (3): test parsed override with SPELL_DURATION placeholder -1; resolveSpellDuration first. vortex: test spread an asymmetric matcher; rewritten.
- p12 summons animate-dead: same placeholder fix. spell-overrides-utility (2): dream added to implemented fixture; 'note' allowed in utility effects.
- conditions-overrides: erinyes rope is now `breakable` (AC 20 HP 90) not escapeDc 16.
- p12-homm-skills: definition lacks raceModifiers in library; test supplies it.
- all-packs / validate: grim validator now allows {cast} inside chooseOne options (bone-binding) and self targeting with a self attribute (scout/prowler sight); heroes-homm manifest counts.spells 54 -> 55; srd uk overlay orphan key aboleth spellEffects[1] -> [2]; grim uk overlay gained hearth-cheer spellEffects[0].ability.name. i18n-convert (2), i18n-real (2), data-integrity-i18n follow from the same overlay fixes; wfrp i18n SRD_CATALOG_SIZE 9398 -> 9403.
- p11b2 bone-binding: count is inside chooseOne options now; test iterates options.
- body-effects legacy: test fixture now writes diseases:0, so the legacy test strips it explicitly. from-character-wfrp + d12-columns snapshot: `diseases: 0` expected. describe-golden snapshot updated (actorIsGrantSource condition).
- fields-contract: wfrpWeaponQuality.castSl had no field row; added `castNum('castSl', true)`.
- spells.test (wfrp) self attribute: fixed by validator change above.

## Budget failures (not raised, caused by the branch; main passes all of them)
Main fbe896c86 passes openapi*, tool-schemas, scope-size. Honest trimming of uk strings gained ~0.03 KB gz against 0.15-0.7 KB needed, so reverted.
- budget request: openapi.test.ts / openapi-4f2 / openapi-4f4, limit 238400 -> measured 241057 (+2657), cause: new optional ability/spell effect fields (leaveMap escape/dot/regurgitate/conditions/maxHeld, breakable, saveEnds.when, endCheck, castSl, wfrpBackfire, summonInline upcastCount/speed, verbalOnly, chance...).
- budget request: tool-schemas.test.ts, spells create/update contentSchema, toolResultChars 31500 -> 31733, same cause.
- budget request: scope-size (uk gzip KB), cause: P12 ability registry/editor/battle strings (+~5 KB raw uk, ~1 KB gz): battles 104.45 -> 105.06; dm/artifacts 83.28 -> 83.47; dm/backgrounds,print,skills* (same as artifacts group, 83.28 -> 83.47 / 82.67 -> 82.79); dm/classes,system 83.06 -> 83.18; dm/feats,races 82.88 -> 83.01; dm/main-skills 83.06 -> 83.19; dm/spells/[id]/edit 82.7 -> 83.37; dm/spells/[id] 74.2 -> 74.76; dm/units/[id]/edit 89.6 -> 90.20; dm/units/new 88.9 -> 89.56; wfrp pack battle 9.76 -> 9.77; wfrp pack characterSheet 11.06 -> 11.08; wfrp pack abilityDisplay 7.43 -> 7.52. 23 scope-size tests red.
