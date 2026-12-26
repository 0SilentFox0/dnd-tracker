import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import type { TurnStateReset } from '@/lib/utils/rules/systems/types';
import { D20_STATE } from '@/systems/d20/rules/public';
import type { BattleParticipant } from '@/types/battle';

export interface RetaliationState {
    used: number;
}

const parseRetaliation = (raw: unknown): RetaliationState | undefined =>
    isRecord(raw) && typeof raw.used === 'number' && Number.isFinite(raw.used)
        ? { used: raw.used }
        : undefined;

export const RETALIATION = participantExt(
    defineModuleExt(D20_STATE, 'retaliation', { parse: parseRetaliation })
);

/** Retaliations given since the owner's turn began, as stored */
export const retaliationsUsedOf = (p: BattleParticipant): number | undefined =>
    RETALIATION.of(p)?.used;

/** Without a count the reaction flag stands for one retaliation */
export const retaliationUsed = (p: BattleParticipant): number =>
    retaliationsUsedOf(p) ?? (p.actionFlags.hasUsedReaction ? 1 : 0);

export const retaliationStateData = (
    p: BattleParticipant,
    used: number
): Partial<BattleParticipant['battleData']> => RETALIATION.patch(p, { used });

export const retaliationResetState: TurnStateReset = (p) =>
    (retaliationsUsedOf(p) ?? 0) > 0 ? RETALIATION.with(p, { used: 0 }) : p;
