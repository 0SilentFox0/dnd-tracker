# 11c-2 final review — feat/ability-coverage-p11c2 (f7ee45bb8..fe2ee7a28)

Reviewer: Opus, read-only, one pass over the diff with targeted reads of the core paths it touches (roll handler, resources schema, persist-resources, counterStrike, cast preflight). Ran `lib/__tests__/system-core-imports.test.ts` only, plus one throwaway `tsx` check of `readResources`.

## Strengths

- **Battle invariants hold.** Every new server path goes through `runBattleMutation` with the existing `applyChanges`/`freeDisengage`/`newBattleAction` builders. Riposte and Reaction Strike run inside the attacker's own resolve (`melee.ts` call sites, `afterAttack` hook → core `counterStrike`), so no out-of-turn mutation exists. `requireOwnTurnActor` is untouched, and the new talent-action, drilled and leaveInFighting entry points all go through it. `counterStrike` re-checks `isActive` for both sides, so a downed Reaction-Strike bearer does not swing.
- **The War Wizard seam is narrow and symmetric.** `warWizardWaiver` is the only predicate. Preflight (`assertWfrpAction` → `{waivesAction}`) and the post-cast update (`casterUpdateOf`) use the same function, `noMagicThisTurn` is reset in `wfrpResetState`, and both cast and channel block on it. The core test `spell-mutation-wfrp-war-wizard.test.ts` covers CN 4/6, missing talent and a second cast.
- **XP pricing is shared between client and server.** `quoteSpell` and `spellXpPrice` are pure and used by both `useKnownSpells` and `advance-handler`. The plan's numbers match: arcane 5→100 and 6→200, petty 3→50 and 4→100, witch 1→200 and 2→300. A free pick blocks a paid buy (`FREE_PICK`), so XP is never charged while a free slot is open. Undo is symmetric: the ledger entry is popped and `knownSpells` is filtered inside the same locked transaction, and `knownSpells` is read under the lock.
- **The lore-picks backfill only adds.** `planLorePicks` builds `after = [...before, ...missing]`, and `--apply` does a compare-and-swap per row inside one transaction. The script defaults to a dry run, and a second run writes nothing (tested).
- **TER-1 is neutral.** A map without `biome` and a flag without `terrain` take the same path as before (`!f.terrain || f.terrain === biome`). The schema field is optional, and `biome-terrain.test.ts` pins all three cases. Moving the flag schema to `flag-base.ts` keeps `effects.ts` at 803, and `flags.ts` and `battles.ts` shrank.
- **The player/DM split on `knownSpells` is sound.** The guard runs only when `!isDM`. Spells from another campaign resolve to no lists, so they are always rejected. Removals never block, and old manual spells stay as "outside".
- **The deviation reporting is honest.** charge-stopper and hardened-against-plague are PARTIAL, and quick-draw and dogged-pursuit stay N. The 210/4/3 result is explained row by row and is still within spec §1 ("212/2/3 — ціль усе одно виконано", minus the two honest PARTIALs).

## Issues

### Critical

**C1. `sessionUsed` is dropped by the core resources reader, so once-per-session powers can be used without limit on the sheet and across battles.**
- Files: `systems/wfrp/rules/state-parts.ts:32` (`wfrpFromStored` reads `stored.resources`), `systems/wfrp/rules/characteristics/sheet-block.ts:188`, `systems/wfrp/rules/sheet-test/index.ts:162,262`, and the core reader at `lib/utils/characters/resources/schema.ts:52-75`.
- What's wrong: `CharacterResourcesSchema.catchall` accepts only a number pool value or a pending *record*. `sessionUsed` is a `string[]`, so `readResources` silently drops it. Checked directly: `readResources({fortune:2, sessionUsed:['tal-a']})` → `{"fortune":2}`. Every reader goes through it:
  - `storedCharacterState` (`lib/utils/characters/resources/battle.ts:34`) → `wfrpFromStored` never sees `sessionUsed`. The sheet participant and the battle participant both start with no used powers.
  - `build-sheet.ts:148` → `sheet-block` always shows `used: false`.
  - `roll-handler.ts:136` writes `{...readResources(locked), ...resourcesAfter}`. The roll that spends a power does store the array. The **next** sheet roll that spends Fortune, any rest or resources PATCH (`rest-handler.ts:113`, `resources-handler.ts:96`), or a battle end (`persist-resources.ts:95`) rewrites the row from the stripped object and erases it.
- Failure scenario: focused-mind on the sheet. Roll with the power → `sessionUsed:['focused-mind']` is stored. Open the roll dialog again: the picker shows the power as available, `rollWfrpSheetTest` sees `used = []`, and the second use succeeds. That breaks the plan check "повторно в ту ж сесію → 409". The same happens in battle with hardened-against-poison: a power spent on the sheet or in an earlier battle is offered again (`conditionEndPowers`), and the server accepts it. The unit tests pass only because they inject `sessionUsed` into the participant state directly (`session-power.test.ts:101-160`). No test goes through `readResources`.
- Second-order issue in the same code: the stale check (`roll-handler.ts:138`, `poolValue`) ignores non-number values, so two concurrent power spends are not detected. `resourcesAfter.sessionUsed = [...used, key]` is also built from the pre-lock snapshot, so it can overwrite a power spent in between. The implementer listed this as a concern. It becomes real once C1 is fixed.
- Fix (smallest, no core change): store the used powers as a pending-style record, e.g. `sessionUsed: { "<abilityKey>": 1 }`. That already passes `pendingValue` (`z.record(string, int)`). Adapt `sessionUsedOf`, `wfrpPersistSessionUsed`, `onSession` and `resourcesAfter`. Then either add `'sessionUsed'` handling to the stale check (compare the record) or merge `now.sessionUsed` with the new key under the lock. Add one test that goes through `storedCharacterState`/`readResources`, and one that runs a sheet roll, then a Fortune roll, then a power roll.

### Important

**I1. The system-core-imports ratchet is red, caused by the new WFRP files.**
- Files: `systems/wfrp/rules/combat/attack-mods/light.ts:3-7` (5 deep core imports: grid `cell-feet`, `geometry`, `occupancy`, vision `light`, `sight`), `systems/wfrp/rules/combat/drilled.ts:4` (`grid/adjacency`), `systems/wfrp/server/battle/talent-action-mutation.ts:24-25` (`grid/adjacency`, `grid/cell-feet`).
- Confirmed: `pnpm test:run lib/__tests__/system-core-imports.test.ts` → 1 failed, "new core imports … has 5/1/2, allowed 0".
- Why it matters: per CLAUDE.md, ratchets only shrink. Raising `system-core-imports-exempt.json` is not an option, and pre-push/`test:run` will fail.
- Fix: re-export the needed helpers through `@/lib/utils/battle/kit` (`isAdjacentOnMap`, `cellFeetOf`, `cellKey`, `gridOf`, `cellsOf`, `isOnMap`, `lightAt`, `hasLightData`, `hasSenseOf`, `sightEnvOf`) and import them from the kit. `feetBetween` in talent-action can then use an existing kit distance helper instead of hand-rolled Chebyshev distance (see m5).

**I2. Size gates are red or were raised without approval, against Global Constraints ("бюджет не піднімається; budget request").**
- Files: `lib/server/content/__tests__/openapi{,-4f2,-4f4}.test.ts` (cap 228_000 → 229_200, raised by the implementers across T10–T17). The scope-size budgets "wfrp pack" are still red, uk: battle 9.75/9.07, characterSheet 11.05/10.28, abilityDisplay 7.43/6.94. The last two are ~+8 %, mostly the new wfrpErrors/wfrpMagic/wfrpRegistry/battleWfrp strings.
- Why it matters: merging leaves `test:run` red, and the OpenAPI bump bypasses the owner decision the plan requires.
- Fix: the owner rules on the budget request (~+1.2 KB OpenAPI, ~+0.7/+0.8/+0.5 KB pack uk). Alternatively, trim: the battleWfrp log texts in 11c-2 are long and could be shortened, and the `wfrpRegistry` option labels could reuse existing ones.

### Minor

- **m1. Reaction Strike order deviates from the spec** (`reaction-markers.ts:41`, `steps/reaction-strike.ts`). The free blow lands *after* the charger's attack (spec §OPT-3: "до атаки нападника"). It is marked PARTIAL in the verdicts, which is acceptable. Note that the Initiative test runs and spends the reaction even when the charge attack is a miss that never needed a reaction. Acceptable as the documented approximation.
- **m2. Client and server allocate picks differently** (`systems/wfrp/hooks/useKnownSpells.ts:84`). `allocatePicks(known, picks, listsOf)` is called without `bought`, while server `pickViolation`/`quoteSpell` skip spells bought with XP. Scenario: a Lore Casting hero picks A for free, buys B for XP, then removes A. The UI puts B in the free slot, marks it `full`, and hides the select. `quoteSpell` returns `FREE_PICK`, so `buyOptions` is empty. The player can neither add a free spell nor buy one. Fix: pass `boughtSpellsOf(ledger)` there too.
- **m3. Free picks can be swapped at will.** `pickViolation` allows remove-then-add of a different spell from the same lists at any time. Canon makes the pick at purchase. Spec §SPELL-1 is silent, so the DM should decide. Also, a player who removes a backfilled Lore spell cannot add it back (it is outside every pick), and only the DM can restore it.
- **m4. Character creation bypasses the guard.** `lib/server/characters/operations/create.ts:204` writes `data.knownSpells` unchecked. Spec scope is PATCH only, so this is just noted.
- **m5. Distract range uses Chebyshev distance on raw positions** (`talent-action-mutation.ts:55-70`). It is wrong on hex maps and ignores token size. Use the kit distance helper (see I1). `DISTRACT_RANGE_FT = 6` is hard-coded, while the spec sketched `rangeYd` as a parameter.
- **m6. `leaveInFighting` is not limited to the start of the turn** (spec: "вихід за Momentum на старті ходу"). It is allowed at any point of the grappled fighter's own turn.
- **m7. `momentum-mutation.ts:26` statically imports `leaveInFighting` from `talent-action-mutation.ts`.** That module is meant to be lazy-loaded via the `talent-action` route `load()`, so the import pulls it into the momentum chunk. Move `leaveInFighting` next to `drilled-momentum.ts`.
- **m8. Copy-paste in the `talent-action` route settings** (`battle-routes.ts:276`): `missing: WFRP_ERRORS.MOMENTUM_UNSUPPORTED`. The message is wrong for an unsupported talent action.
- **m9. Formatting the files were committed without prettier:** `talent-action-mutation.ts:4-6` (single-name import split over three lines, a 90-column import at line 21), `conditions/end-test.ts:154` (`soft` line > 80 columns), `session-power.ts:7-9`, `sheet-test/extra.ts:73`. Run `eslint --fix` on the touched files.
- **m10. War Wizard has no explicit UI affordance** (the spec asked for a button in the cast UI). The server waives the Action automatically, which works, but a player gets no hint that Momentum will be spent.
- **m11. The lore-picks backfill only recognises the new `wfrpSpellPick` rows.** If run before a campaign's feats are re-synced, it is a silent no-op for that campaign, and the hero loses the dynamic list in battle once the sync lands. It also has to be re-run after each campaign sync. Make the dry-run output list per campaign whether its Lore Casting feats are still on `wfrpSpellList` (or accept both shapes) so the operator can see the ordering problem.
- **m12. The core `SheetTestResult.resourcesAfter` was widened to `Record<string, number | string[]>`** (`lib/utils/rules/systems/types.ts:68`), but the core stale check and `readResources` were not taught about arrays. This is the root of C1. If C1 is fixed with a record shape, revert the widening to `PoolValues | Record<string, Record<string, number>>` or keep `PoolValues` and store the record under the pending catchall.

## Declined to judge

- Canon fidelity of the Grim rewrites (Riposte margin = defender SL with the defence weapon, Beat Blade +1 Advantage for *any* attacker, Drilled giving Momentum to *all* adjacent drilled allies): spec §7 tables are the authority and the implementation follows them. I did not re-derive them from the rulebook.
- Marker duration `rounds: 2` approximating "until the end of the attacker's next turn": documented approximation, spec-silent.
- `d12-columns` snapshot failure: pre-existing and independent (ledger).
- The UI component styling of SessionPowerPicker, MapBiomeField and KnownSpellsEditor against the DS rules: not visually checked (no live run in this review).
- tsc: not run (forbidden here). The controller gate must run it.

## Recommendations

1. Fix C1 before merge and add one integration-level test (stored row → participant → roll → stored row) for `sessionUsed`.
2. Clear I1 through kit re-exports. That also lets m5 reuse a kit distance helper.
3. Get the owner's ruling on the I2 budgets in one batch together with the 11c-1 ones.
4. Live run (plan's list): focused-mind twice in one session (it must 409 the second time; this will catch C1 regressions), blade-bind, terrain-strider on a woodland and a desert map, and a minor-gift pick as a player.

## Assessment

**Ready to merge: With fixes**

**Reasoning:** The battle-side work (drilled, war wizard, trades, distract/in-fighting, riposte, reaction strike, biome) is well contained, keeps the mutation and turn invariants, and is covered by focused tests. But the once-per-session powers, a headline 11c-2 feature, do not persist through the core resources reader, so they are effectively unlimited outside a single battle. The core-imports ratchet and the size gates are also red.
