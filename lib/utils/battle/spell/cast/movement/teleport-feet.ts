import { castValueOr } from '@/lib/utils/abilities/engine/core/formula/cast-values';
import {
    TELEPORT_FEET_BOUNDS,
    teleportSelfOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import type { BattleParticipant } from '@/types/battle';

export const castTeleportFeet = (
    teleport: NonNullable<ReturnType<typeof teleportSelfOf>>,
    caster: BattleParticipant | undefined,
    sl: number
): number | undefined =>
    teleport.feet === undefined || typeof teleport.feet === 'number'
        ? teleport.feet
        : caster
          ? castValueOr(teleport.feet, caster, TELEPORT_FEET_BOUNDS, sl)
          : TELEPORT_FEET_BOUNDS[0];
