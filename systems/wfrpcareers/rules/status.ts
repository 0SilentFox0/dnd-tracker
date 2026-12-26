import type { Coin } from '@/lib/constants/characters/inventory';

export type StatusTier = 'brass' | 'silver' | 'gold';

export type Status = { tier: StatusTier; level: number };

export type CoinAmount = { coin: Coin; amount: number };

export const EARN_STATUS_DEFAULT: Status = { tier: 'brass', level: 1 };

export const STATUS_COIN: Record<StatusTier, Coin> = {
    brass: 'cp',
    silver: 'sp',
    gold: 'gp',
};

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
