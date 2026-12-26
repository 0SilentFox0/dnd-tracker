import { isRecord } from '@/lib/utils/common/records/is-record';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

type Need = 'saves' | 'slots';

const WORD_FIELDS = ['kind', 'flag', 'stat', 'type', 'event', 'tick', 'maneuver'];

const needs = (word: string, need: Need): boolean =>
    moduleVocab('ruleNeeds').some((w) => w.id === word && w.needs === need);

export const needsSaves = (word: string): boolean => needs(word, 'saves');

export const needsSlots = (word: string): boolean => needs(word, 'slots');

function keysOf(value: unknown, need: Need): string[] {
    if (Array.isArray(value)) return value.flatMap((v) => keysOf(v, need));

    if (!isRecord(value)) return [];

    return Object.entries(value).flatMap(([name, v]) => {
        if (v === undefined || v === null) return [];

        if (needs(name, need)) return [name];

        return typeof v === 'string'
            ? WORD_FIELDS.includes(name) && needs(v, need)
                ? [v]
                : []
            : keysOf(v, need);
    });
}

/** What in abilities or spells, at any depth, works only with a saving throw */
export const saveKeysOf = (value: unknown): string[] => keysOf(value, 'saves');

/** The same for spell slots */
export const slotKeysOf = (value: unknown): string[] => keysOf(value, 'slots');
