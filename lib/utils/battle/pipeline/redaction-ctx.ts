import { modeGuise } from '@/lib/utils/battle/modes/engine';
import { secretAimsOf } from '@/lib/utils/battle/spell/secret-aim';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import type { RedactionCtx } from '@/lib/utils/battle/view/redaction/visibility';
import type { BattleParticipant } from '@/types/battle';

/** What the log of a player must not name, for entries read back from the store */
export function redactionCtxOf(
    {
        map,
        rules,
        dmUserIds,
    }: Pick<LoadedBattle['meta'], 'map' | 'rules' | 'dmUserIds'>,
    participants: BattleParticipant[],
    userId: string | null
): RedactionCtx {
    const guise = modeGuise(map, participants, userId);

    return {
        participants: guise ? participants.map(guise.participant) : participants,
        rules,
        secretAims: secretAimsOf(
            map,
            { userId, isDM: false, dmUserIds: dmUserIds ?? null },
            participants
        ),
        guise,
    };
}
