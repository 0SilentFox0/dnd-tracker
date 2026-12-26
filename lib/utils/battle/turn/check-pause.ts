import type { BattleParticipant } from '@/types/battle';

type TurnResume = BattleParticipant['battleData']['turnResume'];

/** Stamps the one at `index` and drops the stamp of everybody else; no `at` drops all. */
export function withTurnPause(
    participants: BattleParticipant[],
    index: number,
    at?: number
): BattleParticipant[] {
    return participants.map((p, i) => {
        const next = i === index ? at : undefined;

        if (p.battleData.turnPausedAt === next) return p;

        const { turnPausedAt: _old, ...battleData } = p.battleData;

        return {
            ...p,
            battleData: {
                ...battleData,
                ...(next !== undefined && { turnPausedAt: next }),
            },
        };
    });
}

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

/** What a check queue leaves on a participant who is gone from the turn order. */
export function withoutCheckState(p: BattleParticipant): BattleParticipant {
    const { pendingChecks, turnResume, turnPausedAt, ...battleData } =
        p.battleData;

    return pendingChecks || turnResume || turnPausedAt !== undefined
        ? { ...p, battleData }
        : p;
}
