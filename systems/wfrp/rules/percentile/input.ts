import { parseDieInput } from '@/lib/utils/systems-kit/battle-view';

export const PERCENTILE_SIDES = 100;

export const TENS_OPTIONS = Array.from({ length: 10 }, (_, i) => i * 10);

/** Tens die (00-90) plus units die (0-9); 00 + 0 reads as 100. */
export function composePercentile(
    tens: number | undefined,
    units: number | undefined
): number | undefined {
    if (tens === undefined || units === undefined) return undefined;

    return tens + units || PERCENTILE_SIDES;
}

export const parsePercentileField = (raw: string) =>
    parseDieInput(raw, PERCENTILE_SIDES);
