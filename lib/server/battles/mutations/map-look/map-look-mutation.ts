import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    assertLightsInMap,
    assertLookInMap,
} from '@/lib/server/battles/look-validate';
import { applyLights, applyLook } from '@/lib/utils/battle/map-ops/scene-ops';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError, rejectAction } from '@/lib/utils/battle/store';
import type { MapLookData } from '@/types/api';

export function mapLookMutation(
    ctx: BattleMutationContext,
    body: MapLookData
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    if (hasMapMode(map)) rejectAction(API_ERRORS.BATTLE_LOOK_IN_MODE);

    assertLookInMap(map, body.look);
    assertLightsInMap(map, body.lights);

    const looked = body.look === undefined ? map : applyLook(map, body.look);

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            map: body.lights ? applyLights(looked, body.lights) : looked,
        },
    };
}
