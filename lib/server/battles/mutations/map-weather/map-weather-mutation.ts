import { API_ERRORS } from '@/lib/constants/api-errors';
import { mapWeatherSchema } from '@/lib/schemas/battle/battles';
import { applyWeather } from '@/lib/utils/battle/map-ops/scene-ops';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import type { MapWeatherData } from '@/types/api';

export function mapWeatherMutation(
    ctx: BattleMutationContext,
    body: MapWeatherData
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            map: applyWeather(map, body.weather),
        },
    };
}
