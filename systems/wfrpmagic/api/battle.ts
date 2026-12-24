import type { SystemOpBody } from '@/lib/api/systems-kit';

export interface DispelBody {
    participantId: string;
    targetId: string;
    castId?: string;
    mode: 'persistent';
    roll?: number;
    serverRoll?: boolean;
}

export const dispelOp = (body: DispelBody): SystemOpBody => ({
    action: 'dispel',
    body,
});

export const sustainZoneOp = (body: {
    participantId: string;
    zoneId: string;
    roll?: number;
    serverRoll?: boolean;
}): SystemOpBody => ({
    action: 'sustain-zone',
    body,
});

export const malignantOp = (
    participantId: string,
    on: boolean
): SystemOpBody => ({
    action: 'malignant',
    body: { participantId, on },
});
