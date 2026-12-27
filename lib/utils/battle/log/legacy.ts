import type { LogLine } from '@/types/text';

/** Events written before the structured log: segments joined by " | ", the first one is the headline. */
export function legacyLines(resultText: string): string[] {
    return resultText
        .split(' | ')
        .map((s) => s.trim())
        .filter(Boolean);
}

// HP before and after, HP left, AC and DC as those texts wrote them
const EXACT_NUMBERS =
    /,\s\d+\s→\s\d+(?=$|\s\|)|(?<=HP)\s\(\d+\/\d+\)|\s\(\d+\sHP,\sК[ЗЛ]\s\d+\)|,\s\d+\sHP(?=$|\s\|)|\sпроти\s(?:СК|СЛ|КЗ|КЛ)\s\d+/gu;

export const withoutExactNumbers = (resultText: string): string =>
    resultText.replace(EXACT_NUMBERS, '');

/** Old prefixes of core log keys and where their texts live now */
export const LEGACY_CORE_KEYS: [string, string][] = [
    ['errors.castUnit.', 'abilityText.derived.castUnit.'],
];

export function splitLegacyTriggers(lines: readonly LogLine[]): {
    headline: LogLine;
    lines: LogLine[];
    isTrigger: boolean;
} {
    const [first = '', ...rest] = lines;

    const triggers =
        typeof first === 'string'
            ? /^(Тригери [^:]+):\s*(.+)$/.exec(first)
            : null;

    if (!triggers) return { headline: first, lines: rest, isTrigger: false };

    return {
        headline: triggers[1],
        lines: [...triggers[2].split('; ').filter(Boolean), ...rest],
        isTrigger: true,
    };
}
