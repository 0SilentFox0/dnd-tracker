import { EARN_STATUS_DEFAULT } from './constants';

export type StatusTier = 'brass' | 'silver' | 'gold';

export type Status = { tier: StatusTier; level: number };

/** Careers store the status as free text, so it may be anything */
export function readStatus(raw?: string | null): Status | null {
    const m = /^(brass|silver|gold)\s+(\d{1,2})$/i.exec(raw?.trim() ?? '');

    const level = m ? Number(m[2]) : 0;

    return m && level >= 1
        ? { tier: m[1].toLowerCase() as StatusTier, level }
        : null;
}

export const parseStatus = (raw?: string | null): Status =>
    readStatus(raw) ?? EARN_STATUS_DEFAULT;
