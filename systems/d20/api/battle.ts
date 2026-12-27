import type { SystemOpBody } from '@/lib/api/systems-kit';
import type { CritChoiceData } from '@/types/api';
import type { LegendaryOption } from '@/types/battle/legendary';

export const critChoiceOp = (body: CritChoiceData): SystemOpBody => ({
    action: 'crit-choice',
    body,
});

export const legendaryOp = (body: {
    participantId: string;
    option: LegendaryOption;
}): SystemOpBody => ({ action: 'legendary', body });

export const initiativeSwapOp = (body: {
    actorId: string;
    allyId: string;
}): SystemOpBody => ({ action: 'initiative-swap', body });

export const initiativeSwapRespondOp = (body: {
    actorId: string;
    allyId: string;
    accept: boolean;
}): SystemOpBody => ({ action: 'initiative-swap-respond', body });
