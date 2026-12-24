import { isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import type { BattleParticipant } from '@/types/battle';

/** Whom the map draws. The camera, the minimap and a flight to a token take this list too: they must not give away the place of the rest. */
export const drawnParticipants = (
    participants: BattleParticipant[],
    mode?: Pick<ModeView, 'visibleIds'> | null
): BattleParticipant[] =>
    participants.filter(
        (p) =>
            !p.battleData.reserved &&
            (!mode ||
                (!isEscaped(p) && mode.visibleIds.has(p.basicInfo.id)))
    );
