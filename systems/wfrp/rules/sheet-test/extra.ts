import { SHEET_FORTUNE_KINDS } from '../percentile/fortune';
import type { WfrpSheetExtra } from './types';

import { isRecord } from '@/lib/utils/common/is-record';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

const KEYS = ['fortune', 'rerolls', 'critical'];

export function parseWfrpSheetExtra(raw: unknown): SystemData | undefined {
    if (!isRecord(raw) || Object.keys(raw).some((k) => !KEYS.includes(k)))
        return undefined;

    const { fortune, rerolls, critical } = raw;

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

    return raw;
}

export const wfrpExtraOf = (extra: SystemData | undefined): WfrpSheetExtra =>
    (extra ?? {}) as WfrpSheetExtra;

export function wfrpSheetSpends(extra: SystemData | undefined): string[] {
    return wfrpExtraOf(extra).fortune ? ['fortune', 'fate'] : [];
}

export function wfrpSheetStaleError(pool: string): string {
    return pool === 'fate' ? WFRP_ERRORS.NO_FATE : WFRP_ERRORS.NO_FORTUNE;
}
