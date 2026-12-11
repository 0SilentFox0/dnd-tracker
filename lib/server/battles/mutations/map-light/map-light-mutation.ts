import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    applyAmbientLight,
    applyGridOpacity,
} from '@/lib/utils/battle/map-ops/scene-ops';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import type { MapLightData } from '@/types/api';

export function mapLightMutation(
    ctx: BattleMutationContext,
    body: MapLightData
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const lit =
        body.ambientLight === undefined
            ? map
            : applyAmbientLight(map, body.ambientLight);

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            map:
                body.opacity === undefined
                    ? lit
                    : applyGridOpacity(lit, body.opacity),
        },
    };
}
