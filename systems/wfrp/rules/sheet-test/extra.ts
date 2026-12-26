import { SHEET_SITUATIONS } from '../percentile/test-groups';
import type { WfrpSheetExtra } from './types';

import { isRecord } from '@/lib/utils/common/records/is-record';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { SHEET_FORTUNE_KINDS } from '@/systems/wfrp/rules/percentile/fortune/fortune';

const KEYS = ['fortune', 'rerolls', 'critical', 'situations', 'power'];

const MAX_POWER_KEY = 120;

const MAX_SITUATIONS = 10;

export function parseWfrpSheetExtra(raw: unknown): SystemData | undefined {
    if (!isRecord(raw) || Object.keys(raw).some((k) => !KEYS.includes(k)))
        return undefined;

    const { fortune, rerolls, critical, situations, power } = raw;

    if (
        fortune !== undefined &&
        (typeof fortune !== 'string' ||
            fortune.length > 20 ||
            !(SHEET_FORTUNE_KINDS as readonly string[]).includes(fortune))
    )
        return undefined;

    if (
        rerolls !== undefined &&
        !(
            Number.isInteger(rerolls) &&
            (rerolls as number) >= 1 &&
            (rerolls as number) <= 9
        )
    )
        return undefined;

    if (critical !== undefined && typeof critical !== 'boolean')
        return undefined;

    if (
        situations !== undefined &&
        !(
            Array.isArray(situations) &&
            situations.length <= MAX_SITUATIONS &&
            situations.every(
                (v) => typeof v === 'string' && SHEET_SITUATIONS.includes(v)
            )
        )
    )
        return undefined;

    if (
        power !== undefined &&
        !(
            typeof power === 'string' &&
            power.length > 0 &&
            power.length <= MAX_POWER_KEY
        )
    )
        return undefined;

    return raw;
}

export const wfrpExtraOf = (extra: SystemData | undefined): WfrpSheetExtra =>
    (extra ?? {}) as WfrpSheetExtra;

export function wfrpSheetSpends(extra: SystemData | undefined): string[] {
    const { fortune, power } = wfrpExtraOf(extra);

    return [...(fortune ? ['fortune', 'fate'] : []), ...(power ? ['sessionUsed'] : [])];
}

export function wfrpSheetStaleError(pool: string): string {
    return pool === 'fate' ? WFRP_ERRORS.NO_FATE : WFRP_ERRORS.NO_FORTUNE;
}
