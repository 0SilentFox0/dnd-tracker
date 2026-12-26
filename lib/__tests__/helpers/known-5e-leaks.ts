import leaks from '@/ratchets/known-5e-leaks.json';

/**
 * Places where the core still forces a 5e concept on the d6pool base: name -> `file#text` of the code that does it.
 * `storage` is columns and stored keys, `behaviour` is what the core asks of a system or does itself.
 */
export const KNOWN_5E_LEAKS: Record<string, Record<string, string>> = {
    ...leaks.storage,
    ...leaks.behaviour,
};

export const LEAK_SECTIONS: Record<
    'storage' | 'behaviour',
    Record<string, Record<string, string>>
> = leaks;

/** Why a behaviour group cannot be emptied yet, dated */
export const LEAKS_WAITING: Record<string, string> = leaks.waiting;

export const leaksOf = (
    group: keyof typeof leaks.storage | keyof typeof leaks.behaviour
): string[] => Object.keys(KNOWN_5E_LEAKS[group]).sort();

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
