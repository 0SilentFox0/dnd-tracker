# P12 final review — feat/ability-coverage-p12 (33893f25a..69134286f)

Scope: code paths of all 12 commits, the regenerated SRD/HOMM/Grim rows that the new primitives drive, verdicts.json deltas (43 rows), new tests (read, not run). tsc not run here (controller runs it).

Counts: Critical 0 · Important 9 · Minor 17.

## Critical

None found. Nothing that corrupts snapshots, breaks layering rules or would obviously fail tsc. Two tests will fail, though (I-1, I-2).

## Important

1. **The file-size ratchet fails.** `lib/utils/abilities/schema/effects.ts` has 635 lines, but `ratchets/file-size-exempt.json:14` allows 634, so `lib/__tests__/file-size.test.ts` reports "file grew". The extra line is the stray `import { PushSchema } from './push';` at `schema/effects.ts:62`, which sits between re-export blocks.
   Fix: move that import into the main import group, or drop a blank line. Re-check with `pnpm exec tsx scripts/shared/file-size.ts` (no `--write`). Don't raise the entry.

2. **The harpy test will fail.** `scripts/srd/__tests__/monster-actions-p12-d1.test.ts:146` expects `fx(cast(ROWS.harpy, 20))` to be `[]`. But `cast()` spreads the row's `immunityAfterSave: {hours: 24}` into the resolution, and `outcome-save.ts:323` (`markSaveImmunity`) adds a save-immunity effect on a success. So the list has one entry.
   Fix: assert that no `charmed` or granted effect is present (e.g. `fx(...).every(e => e.abilityKey?.startsWith('save-immunity'))`), or assert exactly the immunity marker.

3. **The swallow damage window does not follow RAW "on a single turn" (controller note 1, ruling D3 not yet applied).** In `lib/utils/battle/participant/swallow.ts:91-100`, a host whose counter is below the threshold hits `continue`, so the counter survives the turn end. It keeps adding up across every creature's turn until the host's own turn starts (`enter-source-turn.ts` reset). For example, 20 damage on prey A's turn plus 15 on prey B's turn triggers a behir save that RAW does not allow.
   Fix: in `regurgitateAtTurnEnd`, clear `swallowDamage` on every host at every turn end, whether or not the threshold was reached. Move `ps = replaceParticipant(ps, withSwallowDamage(current, undefined))` above the `if (amount < cfg.damage) continue;`. The host-turn-start reset then becomes redundant but harmless. Add a test: two turns of 20 each must not trigger the save.

4. **Swallow and Kraken Fling leave the victim Grappled (controller note 1, "grapples on swallow").** Monster-applied grapples are plain `applyCondition grappled` effects with `escapeDc`. Their `abilityKey` is the ability timed key, not `core:grapple:<id>`, so `releaseInvalidGrapples` (`systems/d20/rules/actions/grapple/links.ts`) never sees them. Off-map positions are also kept, so the "apart" test doesn't fire either. As a result:
   - a swallowed creature stays Grappled while swallowed, and after being regurgitated (RAW: "the Grappled condition ends");
   - Kraken Fling throws the target 60 ft and it is still Grappled by the kraken.

   All five swallow rows and fling are graded FULL.
   Fix (engine, preferred): in `applyLeaveMap` (`lib/utils/abilities/registry/effects/leave-map.ts`, engulfed branch around l.150), remove the target's `grappled` effects whose `source.participantId === ownerId` before adding the off-map effect. In `applyPush` (teleport / `toCell`), drop grapples by the pusher when the landing cell is not adjacent. A data-only alternative is a cleanse of `grappled` (bySelf) ahead of `leaveMap`/`push` in the swallow and fling rows.

5. **Enthrall's `when not actorIsEnemy` is always true in a direct cast, so the -10 still lands on every enemy (controller note 3).** The controller assumed the reverse: that it does nothing. For a spell cast, `applyEffect` runs with owner = caster and event `spellCast{actorId: caster}` (`lib/utils/battle/spell/cast/effects.ts:113`). `actorIsEnemy` compares eventActor (the caster) with owner (the caster) and is always false, so `not` is always true. Data: `scripts/srd/overrides/spells-utility.ts:1414-1428`. The verdict ENTHRALL_FIGHTING_AUTOSUCCEED → FULL is wrong either way. Note that `levitate` (`spells-utility.ts:1293`, `when actorIsEnemy`) has the mirror bug: it never immobilizes. That predates P12.
   Fix: take spec option (c). Regrade enthrall to NARRATIVE (or PARTIAL with key `ENTHRALL_FIGHTING_AUTOSUCCEED`) and drop the `when`/effect, because there is no condition that tests the target's side against the caster's. The alternative is a new `targetIsEnemy` condition, which is not a cheap win. Open a tail for levitate.

6. **Remorhaz: the second dot effect bypasses `maxHeld`.** `scripts/srd/overrides/monster-actions-swallow.ts:52-53` gives `maxHeld` (and `regurgitate`/`conditions`) only to dot #1. When the remorhaz already holds 2, `applyLeaveMap` (`leave-map.ts` maxHeld check) skips the acid effect, but the fire effect (no `maxHeld`) still swallows the third victim: off-map, with a fire DoT, no conditions, and no regurgitate.
   Fix: pass `maxHeld` to every dot (`engulfed(dot, { hostTick: true, maxHeld: rest.maxHeld })`). The check excludes the victim itself, so the second effect passes for an accepted victim. Update the `monster-actions-p12-d3.test.ts` assertion `fire.maxHeld` toBeUndefined.

7. **Draw the Poison and other disease cures do nothing in battles started before deploy (controller note 6).** `systems/wfrp/rules/combat/participant.ts:118` writes `diseases` only when it is > 0. `body-effects.ts:47-51` reads `undefined` as 0. A legacy snapshot (no field) and a "no diseases" snapshot therefore look the same, and every disease cure in a running battle is capped to 0. Acid Veins, Gentle Hands and Draw the Poison regress from "queue a cure" to a silent no-op, with no caster cost and no log line.
   Fix: always write `diseases` (including 0) and treat `undefined` as "unknown", meaning no cap (`stats.diseases === undefined ? left : Math.min(left, diseasesLeft)`). Adjust `participant.test.ts` (`toBeUndefined` → `toBe(0)`).

8. **Hearth Cheer does not block Hatred for anyone but the caster (controller note 7).** The aura flag path itself works. `collectModifiers` → `appliesTo` honours `allAllies`/`allEnemies` battle-wide, and `animosityDue` (`passions/effects.ts:47`) passes the full participant list. But `passionsOf` (`systems/wfrp/rules/traits/passions/table.ts:20`) calls `psychBlocked([p], …)`, with only the bearer, so a Hatred passion on any other creature is never blocked. The verdict (PSY_AURA → FULL) is overstated.
   Fix: thread the participant list into `passionsOf(p, ps)` and its callers. Add an engine test where the caster's hearth-cheer blocks an ally's and an enemy's Hatred.

9. **The verdicts graded FULL include rows that don't fully work (controller note 9).** Fix each, or regrade it:
   - enthrall: I-5.
   - behir / purple-worm / remorhaz / tarrasque / kraken swallow: I-3, I-4, I-6.
   - kraken fling: I-4. Also "each creature in the destination space" makes the same save, and that is not modelled; landing next to it is the documented simplification.
   - hearth-cheer: I-8.
   - conjure-celestial: the success half over-scales (+1d12 instead of +0.5d12 per level, `spells-riders.ts:177`), and the heal lacks "+ spellcasting modifier" (controller note 4).

     Recommendation: keep FULL only with a `note` stating both. Otherwise split the success branch: use `upcastDice` per effect rather than per trigger, or leave the success damage unscaled and accept under-scaling. The over-scale is small (about 0.5d12 per level), so a note is acceptable.
   - prismatic-spray violet: the save is rolled at the end of the target's turn, not at the start of the caster's next turn. Acceptable with a note.

   Everything else checked against the 5.2 text matches (dominate ×3 and aboleth, harpy, nalfeshnee, cloaker, mummy, ghost, lamia, dretch, pirates, erinyes, webs, infernal tail, vortex, animate dead, dream).

## Minor

1. **Harpy repeat save (controller note 2): correct per 5.2.** The text says "repeats the save at the end of each of its turns … and whenever it takes damage from a source other than the harpy". The row has the end-of-turn `saveEnds` plus `repeatSaveOnDamage` gated by `not actorIsGrantSource`, which matches. Not modelled: "before moving into damaging terrain". Add a verdict note.
2. **`regurgitate.feet` is not enforced (controller note 1).** `settleReturns` places the creature next to the host, which is always within 5/10 ft unless the area is crowded, so the deviation is negligible. Document it in battle.md. No fix needed.
3. **Inline summon speeds (controller note 5)** match 5.2: Skeleton 30, Zombie 20, Ghoul 30, Steed 60, Arcane/Bigby's hand 60, Draconic Spirit 30, Animated Object 30, Giant Insect 40, Unseen Servant 15, Mage Hand 30, Flaming Sphere 30. The exception is **Faithful Hound** (`scripts/srd/overrides/spells.ts:2180`): RAW the hound stays where it is (it does not move), so drop `speed: 30` and remove `faithful-hound` from the "mobile" list in `spell-overrides-p12-summons.test.ts`. Floating Disk 30 and Familiar 30 are reasonable defaults.
4. **Double Shot sheet display (controller note 8).** `lib/utils/characters/sheet/build-sheet.ts:236` now shows max targets without the ranged +1, and decision 16's "shown per attack instead" was not built. Add `kindTargetsBonus(p, 'ranged')` to the ranged attack rows in the sheet (or to a "ranged" line).
5. **Kind-scoped `minTargets`, and `maxTargets` for melee or aoe, are no longer baked or applied anywhere.** `bake.ts:140` `isKindScopedTargets` excludes them; `max-targets.ts` adds only the ranged bonus. No current data uses them (only double-shot is ranged), but the editor allows them. Either restrict the exclusion to `attackKind === 'ranged' && stat === 'maxTargets'`, or apply the bonus in every branch.
6. **breakFree and stanch without `targetId` fall back to the actor.** `break-free.ts:62` and `stanch.ts:40`: when only an adjacent ally qualifies, the action is spent on the actor. For breakFree that logs a miss with roll 0 vs AC 0; for stanch it logs nothing. Fall back to the first entry of `breakFreeTargets`/`stanchTargets`.
7. **Validation error for breakable/stanchable reads "no adjacent enemy".** `availability.ts:152`: add reasons such as `noRestraint` / `noWound`, or map both to `noAdjacentAlly`.
8. **breakFree picks the "best" attack by average damage** and ignores the restraint's immunity and vulnerability, and the restrained attacker's disadvantage (`break-free.ts` `bestAttack`). For example, an ettercap web is immune to bludgeoning, so a mace user deals 0 while holding a dagger. Prefer the best effective damage against `web.immune`/`vulnerable`.
9. **Duplicate log lines.** In `handlers.ts:401-436`, `done('🪢')` plus a full `breakFree*` line gives two 🪢 lines. The stanch messages start with " — " (tail style) but are pushed as separate lines. Pass the result as `done(icon, spent, tail)` instead.
10. **`verbalCastBlocked` ignores DM casts** (`spell-mutation.ts:146`), while `spellGesturesFail` skips `isDMCast`. Make them consistent. The spellbook UI also does not grey out V spells, so the player only sees a generic "cannot cast" error. Consider a specific error key.
11. **The `spellFailure` editor defaults to `somaticOnly: true`** (`flag-rows-spell.ts`), so toggling verbalOnly creates an "S and V" requirement (AND). Mention in the field help that the two combine, or make them exclusive.
12. **Aboleth Dominate Mind** (`monster-actions.ts:282`): RAW lasts "until the aboleth dies". `endsOn: 'sourceDown'` now exists, so add it to the charmed condition. "Within 60 ft" control is not modelled; add a note.
13. **Erinyes rope** does not end when the erinyes uses Entangling Rope again or releases it as a Bonus Action. It is the documented simplification; add a verdict note.
14. **Infernal Tail.** The wound is necrotic DoT, but RAW it "loses Hit Points" (no damage type, so no resistance applies). `endsOnHealed` fires on any heal, while RAW only a spell closes it. Both are small; add notes.
15. **`teleportSelfDepart` describes the raw condition key.** `describe-spell-only.ts:347` passes `condition: 'surprised'`, so the uk UI shows the English key. Wrap it in a condition label segment.
16. **`wfrpAbilitiesOf`** (`participant.ts:99`): `downtime?.ailments.filter` throws if a stored `downtime` object lacks `ailments`. The type says it is required, but it is JSON from the DB. Use `downtime?.ailments?.filter(...)`.
17. **Import cycles.** New imports: `run-abilities` → `battle/participant/swallow` → `saves/access` + `rules/systems`, and `registry/effects/leave-map` → `swallow`. Run `pnpm cycles` before merge; the baseline must not grow.

## Primitives checked and OK

- `saveEnds.when: 'trigger'`: skipped at turn end via `waitsOutsideTurnEnd`; rolled by `repeatSave`.
- Linked charm side restore in `removeEffects`: idempotent with `restoreCharm`; the concentration path is fine.
- `linkAnchor` on charm: skips when charmed was resisted or the target is immune.
- verbalOnly preflight: runs before `chooseSlot`, so no slot is spent.
- `leaveMap` conditions, `maxHeld` and `dot.tick`.
- `breakable` patch only when the effect is not blocked.
- `endsOn: 'sourceDown'` in `withPlacement`.
- `dot.endCheck` plus `rollCheck`.
- `push.landNear`.
- `actorIsGrantSource` (`grantSourceId` wired in both `evaluateCondition` call sites).
- `summonInline` `upcastCount`/`speed` (no cap downstream, as decision 8 says).
- Zone `upcastDice` (`castLevel` passed from `cast-execute.ts:371`; `onRound` mapped too).
- Tally `onFail` banish (blinded removed first; source kept).
- `castSpellOnHit.chance` (gate before `pickOne`).
- `kindTargetsBonus`.
- `teleportSelf.departCondition` (adjacent hostile only, via the system attribute).
- `wfrpBackfire`: `castSpell` runs `expandChosen` first, so the chosen option reaches `cast.effects`; the registry row's `apply` is a no-op, so there is no double hit.
- `QualityRef.minSl`/`castSl` (frozen by `freezeCastValues` inside the grant).
- WFRP disease cap (apart from I-7).
- i18n: en and uk key sets are identical for all 10 touched namespaces.
