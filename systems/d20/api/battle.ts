import type { SystemOpBody } from '@/lib/api/battle-ops';
import type { CritChoiceData } from '@/types/api';

export const critChoiceOp = (body: CritChoiceData): SystemOpBody => ({
    action: 'crit-choice',
    body,
});

export const initiativeSwapOp = (body: {
    actorId: string;
    allyId: string;
}): SystemOpBody => ({ action: 'initiative-swap', body });

export const initiativeSwapRespondOp = (body: {
    actorId: string;
    allyId: string;
    accept: boolean;
}): SystemOpBody => ({ action: 'initiative-swap-respond', body });
