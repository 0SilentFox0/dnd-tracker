import { isRecord } from '@/lib/utils/common/is-record';

/** Field names and vocabulary words that mean nothing where nobody rolls a saving throw */
const SAVE_WORDS: ReadonlySet<string> = new Set([
    'save',
    'saveEnds',
    'cureSave',
    'repeatSave',
    'saveAdvantage',
    'saveDisadvantage',
    'autoFailSave',
    'evasion',
    'savingThrow',
    'saveResult',
    'saveResolved',
    'failedSave',
]);

const WORD_FIELDS = ['kind', 'flag', 'stat', 'type', 'event', 'tick'];

export const needsSaves = (word: string): boolean => SAVE_WORDS.has(word);

/** What in abilities or spells, at any depth, works only with a saving throw */
export function saveKeysOf(value: unknown): string[] {
    if (Array.isArray(value)) return value.flatMap(saveKeysOf);

    if (!isRecord(value)) return [];

    return Object.entries(value).flatMap(([name, v]) => {
        if (v === undefined || v === null) return [];

        if (needsSaves(name)) return [name];

        return typeof v === 'string'
            ? WORD_FIELDS.includes(name) && needsSaves(v)
                ? [v]
                : []
            : saveKeysOf(v);
    });
}
