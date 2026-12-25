import type { MutationResult } from './types';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    withModeAfterMutation,
    withModeAfterSettle,
} from '@/lib/utils/battle/modes/server';
import { withGrantExpiry } from '@/lib/utils/battle/pipeline/grant-expiry';
import {
    withoutSceneStateOnEnd,
    withoutTimedTerrainOnEnd,
    withPlacement,
    withPlanSettled,
    withVictory,
} from '@/lib/utils/battle/pipeline/post-mutation';
import { sweepDeadZones } from '@/lib/utils/battle/spell/zone-triggers';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import { planHolds } from '@/lib/utils/battle/turn/victory';

/** Placement, zone sweep, victory, plan and mode settling on the planned result. */
export function settlePhase(args: {
    loaded: LoadedBattle;
    withPlan: MutationResult;
    isDryRun: boolean;
    rng: Rng;
    skipGrantExpiry: boolean;
}): MutationResult {
    const { loaded, withPlan, isDryRun } = args;

    const currentPlan =
        withPlan.scene?.plan !== undefined
            ? withPlan.scene.plan
            : loaded.meta.plan;

    const mapOf = (result: MutationResult) =>
        currentMapOf(result.scene, loaded.meta.map);

    const expired = isDryRun
        ? withPlan
        : withGrantExpiry(loaded.participants, withPlan, {
              round: withPlan.scene?.round ?? loaded.scene.round,
              rules: loaded.meta.rules,
              rng: args.rng,
              map: mapOf(withPlan),
              skip: args.skipGrantExpiry,
          });

    const unswept = withPlacement(
        mapOf(expired),
        {
            status: loaded.scene.status,
            round: loaded.scene.round,
            participants: loaded.participants,
        },
        expired,
        !isDryRun,
        loaded.meta.rules
    );

    const swept = sweepDeadZones(
        mapOf(unswept),
        unswept.participants,
        loaded.meta.rules
    );

    const placed = swept
        ? { ...unswept, scene: { ...unswept.scene, map: swept } }
        : unswept;

    const victorious = withVictory(
        loaded.scene,
        isDryRun
            ? placed
            : withModeAfterMutation(mapOf(placed), loaded.scene, placed),
        loaded.meta.rules,
        planHolds(currentPlan)
    );

    if (isDryRun) return victorious;

    const settled = withPlanSettled(currentPlan, victorious);

    const ended = withoutTimedTerrainOnEnd(
        mapOf(settled),
        loaded.scene.status,
        settled
    );

    return withoutSceneStateOnEnd(
        loaded.scene,
        withModeAfterSettle(mapOf(ended), loaded.scene, ended)
    );
}
