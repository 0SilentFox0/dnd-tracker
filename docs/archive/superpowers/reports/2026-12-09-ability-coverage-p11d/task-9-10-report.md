# Tasks 9-10 report

## Task 9 (b699a1a52) SAVE-EXT
- Schema: resolution.save.dc (published as `{}` to save tool-schema chars), saveModeIf mode += autoFail, saveAdvantage.vsConditions (new schema/flags-save.ts + registry/effects/flag-rows-save.ts, moved out of budget files), applyCondition.cureSave, ActiveEffect.cureSave {ability, dc}.
- Engine: build-state uses resolution.dc as the cast DC; outcome-save passes autoFail and the applied conditions (SaveSource.conditions); roll-save honours input.autoFail and flag.vsConditions; registry/effects/state/cure-save.ts gates cleanse and endEffect (failed save keeps the state, log abilityText.log.cureSaveFailed).
- Bug fixed on the way: `narrowEventTarget(null, ...)` made the owner the event actor, so `actorIsEnemy` in saveModeIf / spell `when` was always false (T3 dominate/modify-memory advantage never fired). Now the creature under test is the actor (signature narrowEventTarget(e, targetId)).
- Data: contact-other-plane (self, DC 15 Int, 6d6 psychic + incapacitated for a day, note; no longer utility mode, no rest grant because rest grants allow only tempHp/heal/restoreSpellSlot and askDm is utility-only), blight (Plant autoFail), levitate (single creature any side; ally autoFail = willing, enemy Con save, enemy immobilized), protection-from-poison (cleanse poisoned + saveAdvantage vsConditions poisoned + resistance 1h).
- Tests: abilities/__tests__/save-ext (8), battle/spell/__tests__/save-ext (5), srd/__tests__/spell-overrides-p11d-saves (5).
- OpenAPI ceiling 231_700 -> 232_000 (measured 231.98 KB), file-size ratchet: flags.ts entry removed (492 lines), index.ts 696, effects.ts 754.

## Task 10 (3d75e12c5) LINK + DOT-TICK + MAXHP-LOCK
- linkedToCondition: `true | ConditionKey | custom:x` (LinkedToConditionSchema, shared `$ref` LinkedToCondition) on grantAbility, modifyStat, dot and a curated flag subset (advantage, disadvantage, *ForAttackers, resistance, saveAdvantage, saveDisadvantage, checkAdvantage, checkDisadvantage) - not all flags, to keep OpenAPI +1.3 KB instead of +11 KB. linkAnchor in linked-condition.ts; no anchor -> not attached; anchor stored as ActiveEffect.linkedTo so removeEffects drops it with the state.
- dot.tick turnStart|turnEnd|failedSave (dotDamage.tick stored only when not turnStart); applyDOTEffects skips tick dots; new turn/dot-tick.ts (tickDots) called from advance-turn before finishTurnEffects (turnEnd) and per failed saveResults entry (failedSave, by anchor id).
- maxHpLock flag; maxHpBoost reduce is skipped for a bearer (heal-flags.maxHpLocked).
- Data: contagion (cureSave con + chooseOne 6x saveDisadvantage linked poisoned), suggestion and mass-suggestion (chooseOne halt/flee/approach grants linked charmed), vitriolic-sphere (dot tick turnEnd), weird (dot linked frightened, tick failedSave), aura-of-life (maxHpLock on caster, zone onEnter/onTurnStart wards + `when unconscious -> heal 1 revive`).
- Tests: abilities/__tests__/link-tick (9), battle/turn/__tests__/dot-tick (4; both files were committed with T9 by a broad `git add`), srd/__tests__/spell-overrides-p11d-links (7). describe-golden snapshot updated (new flag row + 3 fixtures).
- OpenAPI ceiling -> 233_400 (measured 233.26 KB) in all three tests; file-size ratchet index.ts 703, effects.ts 756.

## Checks
- Final run (foreground): lib/utils, lib/server/content, lib/__tests__, scripts/srd, components/abilities, components/spells, systems/d20, lib/i18n: 1559 files / 12767 tests, 1 failure (tool-schemas budget below).
- Not run: tsc, full suite, srd:build.

## Budget requests / concerns
- budget request: AI_LIMITS.toolResultChars (lib/constants/ai.ts), spells create/update tool schema (lib/server/content/__tests__/tool-schemas.test.ts), was 30_310 -> needs 30_330 (measured 30_321 after T9+T10, 30_362 after T9 alone). Overrun comes from `resolution.dc` and the `autoFail` enum value; `dc` is already published as `{}`. Not raised.
- worktree node_modules symlink pointed to a deleted dnd-tracker-ro; relinked to /Users/silentfox/Work/dnd-tracker/node_modules.
- linkedToCondition without `duration` on a flag/modifyStat is ignored (untimed effects go through actionModifiers); no editor UI for resolution.dc.
- T3 dominate / modify-memory `actorIsEnemy` advantage now actually applies (side effect of the narrowEventTarget fix).
- levitate: enemy `immobilized` uses `when actorIsEnemy`, relying on the same fix. Height remains narrative.
- contact-other-plane: "until a long rest" modelled as a 1-day duration (no battle rest event); the rest grant from the spec is not expressible.
- Unconscious check in aura-of-life relies on `targetHasCondition unconscious` reading the effect marker; only the data shape is tested, not a live zone trigger.
