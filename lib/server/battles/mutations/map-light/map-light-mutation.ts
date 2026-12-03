import { API_ERRORS } from '@/lib/constants/api-errors';
import { applyAmbientLight } from '@/lib/utils/battle/map-ops/scene-ops';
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

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            map: applyAmbientLight(map, body.ambientLight),
        },
    };
}
