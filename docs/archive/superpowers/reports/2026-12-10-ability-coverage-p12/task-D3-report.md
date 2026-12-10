# D3 (T4 REGURGITATE) report

Status: DONE_WITH_CONCERNS (tests written, not run, per rules).

## What was built
- `leaveMap` schema moved to `lib/utils/abilities/schema/leave-map.ts` (keeps `schema/effects.ts` under its ratchet) with new optional fields: `dot.tick: 'sourceTurnStart'` (P1b), `conditions: ('blinded'|'restrained')[]` (P1c), `maxHeld` 1-6 (P1d), `regurgitate {damage, dc, feet}` (P1).
- Registry fields moved to `registry/effects/leave-map-fields.ts`; i18n (uk/en) for fields, summary and log lines; `dot.tick` option set mapped in `registry-labels.ts`.
- `applyLeaveMap`: conditions come from the rule system's `conditionSet.effectInput` and ride on the off-map effect (removed with it); `dot.tick` is stored in `dotDamage.tick`; `maxHeld` rejects a new victim when the host already holds N other creatures; `offMap.regurgitate` stored on the swallowed.
- `lib/utils/battle/participant/swallow.ts`: `heldBy`, `trackSwallowDamage`, `resetSwallowDamage`, `regurgitateAtTurnEnd`.
  - Counter `battleData.swallowDamage` on the host; increments in `runAbilities` on `damageTaken` only when the actor currently holds the target and that hold has `regurgitate` (so any damage path that emits the event counts: attacks, spell effects, reactions).
  - Reset in `processTurnStart` (enter-source-turn.ts) when the host's own turn begins.
  - Check in `advanceTurn` right after the ending creature's turn-end dots: every host whose counter reached its threshold makes a Con save (`savesOf(rules).roll`); the counter is spent either way. Fail: all held creatures lose the engulf effect and get Prone (`conditionSet.apply`); they are placed next to the host by the existing `withPlacement`/`settleReturns`. Success: log line only.
- Data: new `scripts/srd/overrides/monster-actions-swallow.ts` (swallow + engulf rows; shared helpers `withFilter/sizedTo/grappledBy/ifSize` moved into `monster-action-helpers.ts`; `monster-actions.ts` shrank 496 -> 429). `pnpm srd:build` run, `spells.json` regenerated.
  - behir 1/30/DC14/10ft, kraken 4/50/DC25/10ft (restrained only), worm 3/30/DC21/5ft, remorhaz 2/30/DC15/5ft (acid+fire, hold on first effect only), tarrasque 6/60/DC20/10ft. Host-turn ticks for behir, worm, remorhaz, tarrasque, gelatinous cube. Kraken and shambling mound keep the bearer-turn tick (SRD text says "its turns" = the swallowed creature's).
  - Gelatinous cube: Restrained only (suffocating / no V spells not modelled); shambling mound: Blinded + Restrained.
- Verdicts: behir/kraken/purple-worm/remorhaz/tarrasque swallow PARTIAL -> FULL (keys []). cube/mound engulf stay FULL, now honest.
- `ratchets/file-size-exempt.json` shrank (effects index 654->627, schema 657->642).

## Interpretation of the damage window
"Per host turn": counter resets when the host's turn starts; it counts damage the host takes from creatures it holds until some turn ends with the counter at or above the threshold; that is the "end of that turn" at which the Con save is rolled (the end of whichever creature's turn it is), then the counter is spent. It is not strictly per single initiative slot (damage over several creatures' turns within one host cycle adds up); change if the owner wants a stricter window.

## Known gaps / concerns
- `regurgitate.feet` is stored/displayed but placement uses the existing `returnCell` (nearest free cell to the host), not a hard N-ft cap.
- Review item (d) from research (does `releaseInvalidGrapples` drop the grapple on swallow) was not checked.
- The regurgitate check runs only when the ending creature actually takes a turn (inside `ending && takesTurn`).
- `processTurnStart` no longer returns the identical `turn` object when nothing ticked (returns a copy with reset counter).
- Budget request (possible): OpenAPI/schema size - the leaveMap schema gained 4 optional fields; I could not measure.
- Tests written, not run: `lib/utils/battle/participant/__tests__/swallow.test.ts`, `scripts/srd/__tests__/monster-actions-p12-d3.test.ts`. Existing describe/golden snapshots for leaveMap engulfed should be unchanged (new segments are empty when fields are absent).
