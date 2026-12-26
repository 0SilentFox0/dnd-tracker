import type { BattleParticipant } from '@/types/battle';

type TurnResume = BattleParticipant['battleData']['turnResume'];

/** Sets or (with undefined) drops the mark of what the server still owes the turn of one participant. */
export function withTurnResume(
    participants: BattleParticipant[],
    index: number,
    turnResume: TurnResume
): BattleParticipant[] {
    return participants.map((p, i) => {
        if (i !== index || p.battleData.turnResume === turnResume) return p;

        const { turnResume: _old, ...battleData } = p.battleData;

        return {
            ...p,
            battleData: { ...battleData, ...(turnResume && { turnResume }) },
        };
    });
}
