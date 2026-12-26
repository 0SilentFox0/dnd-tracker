import { readSheetEffects } from './read';
import type { SheetEffectEntry } from './schema';

import { isRecord } from '@/lib/utils/common/records/is-record';

const NO_REST_FLAG = 'noRestBenefit';

/** Cheap check on the raw JSON column, so the clock is read only when a denial may apply. */
export const mayDenyRest = (raw: unknown): boolean =>
    Array.isArray(raw) &&
    raw.some(
        (e) =>
            isRecord(e) &&
            Array.isArray(e.modifiers) &&
            e.modifiers.some((m) => isRecord(m) && m.flag === NO_REST_FLAG)
    );

const denies = (e: SheetEffectEntry) =>
    !!e.modifiers?.some((m) => m.kind === 'flag' && m.flag === NO_REST_FLAG);

/** A live `noRestBenefit` effect makes the next rest restore nothing and is consumed by it. */
export function restDenial(
    raw: unknown,
    gameMinutes: number
): { denied: boolean; kept: SheetEffectEntry[] } {
    const list = readSheetEffects(raw, gameMinutes);

    const denied = list.some(denies);

    return { denied, kept: denied ? list.filter((e) => !denies(e)) : list };
}
