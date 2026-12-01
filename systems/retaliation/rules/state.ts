import { isRecord } from '@/lib/utils/common/is-record';
import type { TurnStateReset } from '@/lib/utils/rules/systems/types';
import {
    d20State,
    d20StateData,
    registerD20Ext,
} from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

export interface RetaliationState {
    used: number;
}

declare module '@/systems/d20/rules/public' {
    interface D20ParticipantState {
        retaliation?: RetaliationState;
    }
}

const parseRetaliation = (raw: unknown): RetaliationState | undefined =>
    isRecord(raw) && typeof raw.used === 'number' && Number.isFinite(raw.used)
        ? { used: raw.used }
        : undefined;

registerD20Ext({
    key: 'retaliation',
    read: (ext) => {
        const retaliation = parseRetaliation(ext);

        return retaliation ? { retaliation } : {};
    },
    write: (state) => state.retaliation,
});

/** Retaliations given since the owner's turn began, as stored */
export const retaliationsUsedOf = (p: BattleParticipant): number | undefined =>
    d20State(p).retaliation?.used;

/** Without a count the reaction flag stands for one retaliation */
export const retaliationUsed = (p: BattleParticipant): number =>
    retaliationsUsedOf(p) ?? (p.actionFlags.hasUsedReaction ? 1 : 0);

export const retaliationStateData = (
    p: BattleParticipant,
    used: number
): Partial<BattleParticipant['battleData']> =>
    d20StateData(p, { retaliation: { used } });

export const retaliationResetState: TurnStateReset = (p) =>
    (retaliationsUsedOf(p) ?? 0) > 0
        ? {
              ...p,
              battleData: {
                  ...p.battleData,
                  ...retaliationStateData(p, 0),
              },
          }
        : p;
