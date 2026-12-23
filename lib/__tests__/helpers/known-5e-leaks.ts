import leaks from '@/ratchets/known-5e-leaks.json';

/** Places where the core still forces a 5e concept on the d6pool base: name -> `file#text` of the code that does it. */
export const KNOWN_5E_LEAKS: Record<string, Record<string, string>> = leaks;

export const leaksOf = (group: keyof typeof leaks): string[] =>
    Object.keys(KNOWN_5E_LEAKS[group]).sort();

/** Keys of a core object that are not listed as system-neutral, with a prefix for nested ones */
export const foreignKeys = (
    value: object,
    neutral: readonly string[],
    prefix = ''
): string[] =>
    Object.keys(value)
        .map((key) => `${prefix}${key}`)
        .filter((key) => !neutral.includes(key))
        .sort();
