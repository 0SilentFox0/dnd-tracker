import { isAdjacentInPlay } from '@/lib/utils/battle/grid/adjacency';
import {
    isActive,
    isHostile,
} from '@/lib/utils/battle/kit';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** The actor itself and adjacent non-hostile creatures that satisfy `has`. */
export const selfOrAllyWith = (
    actor: BattleParticipant,
    participants: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    has: (p: BattleParticipant) => boolean
): BattleParticipant[] =>
    participants.filter(
        (p) =>
            has(p) &&
            !p.battleData.reserved &&
            (p.basicInfo.id === actor.basicInfo.id ||
                (isActive(p) &&
                    !isHostile(map, actor, p) &&
                    canInteract(actor, p) &&
                    isAdjacentInPlay(map, actor, p)))
    );
