import { controlledByDm } from '@/lib/utils/battle/participant/unit-control';
import type { BattleParticipant } from '@/types/battle';
import type { CampaignDiceStyles, DiceStyle } from '@/types/dice-style';

export function diceOwnerResolver(
    participants: readonly BattleParticipant[],
    styles: CampaignDiceStyles | null
): (participantId: string) => DiceStyle | undefined {
    return (participantId) => {
        const p = participants.find((x) => x.basicInfo.id === participantId);

        if (!p || !styles) return undefined;

        return controlledByDm(p, styles.dmUserId)
            ? styles.styles[styles.dmUserId]
            : styles.styles[p.basicInfo.controlledBy];
    };
}
