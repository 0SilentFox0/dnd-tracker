import { LEDGER_MAX } from '@/systems/wfrp/rules/public';

import { isRecord } from '@/lib/utils/common/is-record';

export type CareerSnapshot = {
    careerId: string;
    tier: 1 | 2 | 3 | 4;
    ticks: string[];
    /** Standing lost to Burdens of Power, regained one per Income Endeavour (p196) */
    standingLoss?: number;
};

/** Undo record of the last XP-charged career change (`from` absent = no career before) */
export type CareerChange = {
    from?: CareerSnapshot;
    cost: number;
    ledgerTop: string | null;
};

export type CareerState = CareerSnapshot & {
    lastChange?: CareerChange;
};

export const CAREER_TIERS = [1, 2, 3, 4] as const;

const isTier = (v: unknown): v is CareerState['tier'] =>
    (CAREER_TIERS as readonly unknown[]).includes(v);

const readTicks = (ticks: unknown): string[] | undefined =>
    Array.isArray(ticks) &&
    ticks.length <= LEDGER_MAX &&
    ticks.every(
        (t) => typeof t === 'string' && t.length >= 1 && t.length <= 100
    ) &&
    new Set(ticks).size === ticks.length
        ? [...ticks]
        : undefined;

const readStandingLoss = (raw: unknown): { standingLoss?: number } | null => {
    if (raw === undefined) return {};

    return Number.isInteger(raw) &&
        (raw as number) >= 1 &&
        (raw as number) <= 20
        ? { standingLoss: raw as number }
        : null;
};

function readSnapshot(raw: unknown): CareerSnapshot | undefined {
    if (
        !isRecord(raw) ||
        typeof raw.careerId !== 'string' ||
        raw.careerId.length < 1 ||
        raw.careerId.length > 64 ||
        !isTier(raw.tier)
    )
        return undefined;

    const ticks = readTicks(raw.ticks);

    const loss = readStandingLoss(raw.standingLoss);

    if (!ticks || !loss) return undefined;

    return { careerId: raw.careerId, tier: raw.tier, ticks, ...loss };
}

function readChange(raw: unknown): CareerChange | undefined {
    if (!isRecord(raw)) return undefined;

    const from = raw.from === undefined ? undefined : readSnapshot(raw.from);

    if (
        (raw.from !== undefined && !from) ||
        !Number.isInteger(raw.cost) ||
        (raw.cost as number) < 0 ||
        !(raw.ledgerTop === null || typeof raw.ledgerTop === 'string')
    )
        return undefined;

    return {
        ...(from ? { from } : {}),
        cost: raw.cost as number,
        ledgerTop: raw.ledgerTop,
    };
}

export function readCareer(raw: unknown): CareerState | undefined {
    const snapshot = readSnapshot(raw);

    if (!snapshot || !isRecord(raw)) return undefined;

    const change =
        raw.lastChange === undefined ? undefined : readChange(raw.lastChange);

    return { ...snapshot, ...(change ? { lastChange: change } : {}) };
}

/** The sheet form sends the level and its marks only: the undo record and the lost Standing belong to the operations */
export function careerInput(raw: unknown): CareerSnapshot | undefined {
    return isRecord(raw)
        ? readSnapshot({
              careerId: raw.careerId,
              tier: raw.tier,
              ticks: raw.ticks,
          })
        : undefined;
}
