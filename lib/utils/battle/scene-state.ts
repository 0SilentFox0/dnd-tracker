import { hashJson } from '@/lib/utils/battle/store/stable-json';
import type {
    BattleSceneState,
    ScenePatch,
} from '@/lib/utils/battle/store/types';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';

export const resetSceneState = (
    rules: Ruleset,
    slot: SystemSlot | undefined
): SystemSlot | undefined =>
    (ruleSystemOf(rules).combat.turn?.resetScene ?? []).reduce(
        (acc, reset) => reset(acc),
        slot
    );

/** Patch for a turn change: only the slot that actually changed */
export const sceneResetPatch = (rules: Ruleset, slot: SystemSlot | undefined) =>
    sceneStatePatch(slot, resetSceneState(rules, slot) ?? null);

/** `after` absent = the step says nothing, the state stays; erasing it is always a written null */
export const sceneStatePatch = (
    before: SystemSlot | undefined,
    after: SystemSlot | null | undefined
): { sceneState?: SystemSlot | null } =>
    after === undefined || hashJson(before ?? null) === hashJson(after)
        ? {}
        : { sceneState: after };

export function applyScenePatch(
    scene: BattleSceneState,
    patch: ScenePatch
): BattleSceneState {
    const {
        map: _map,
        mapState: _mapState,
        mapRef: _mapRef,
        sceneState,
        ...rest
    } = patch;

    return {
        ...scene,
        ...rest,
        sceneState:
            sceneState === undefined
                ? scene.sceneState
                : (sceneState ?? undefined),
    };
}
