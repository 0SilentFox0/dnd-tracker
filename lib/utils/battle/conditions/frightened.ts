import { hasCondition } from './query';

import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
import {
    isRevealed,
    sightBlocked,
    type SightEnv,
} from '@/lib/utils/battle/vision/sight';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function seesFrightSource(
    map: BattleMapConfig | null | undefined,
    bearer: BattleParticipant,
    source: BattleParticipant,
    participants: BattleParticipant[] = [bearer, source],
    sight: Pick<SightEnv, 'cellFeet' | 'emitters'>
): boolean {
    return (
        isActive(source) &&
        !hasCondition(bearer, 'blinded') &&
        (!hasCondition(source, 'invisible') ||
            isRevealed(participants, source, bearer)) &&
        !sightBlocked(
            {
                map,
                participants,
                cellFeet: sight.cellFeet,
                emitters:
                    sight.emitters ??
                    sightEnvOf(map, participants, sight.cellFeet).emitters,
            },
            bearer,
            source
        ) &&
        wallsAllowSight(map, bearer, source, sight.cellFeet)
    );
}
