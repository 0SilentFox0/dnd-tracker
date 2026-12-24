import type { SystemOpBody } from '@/lib/api/systems-kit';

export const frenzyOp = (body: {
    participantId: string;
    roll?: number;
    serverRoll?: boolean;
}): SystemOpBody => ({
    action: 'frenzy',
    body,
});

export const intimidateOp = (body: {
    participantId: string;
    targetId: string;
    roll?: number;
    serverRoll?: boolean;
}): SystemOpBody => ({
    action: 'intimidate',
    body,
});

export const passionOp = (body: {
    participantId: string;
    mode: 'vent' | 'release';
    key?: string;
}): SystemOpBody => ({
    action: 'passion',
    body,
});
