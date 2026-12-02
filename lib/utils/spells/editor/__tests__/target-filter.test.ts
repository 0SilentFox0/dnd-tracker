import { describe, expect, it } from 'vitest';

import {
    type SaveResolution,
    setFilterField,
    setSaveExtra,
} from '@/lib/utils/spells/editor/target-filter';

describe('setFilterField', () => {
    it('sets a field on an empty filter', () => {
        expect(setFilterField(undefined, 'maxCr', 2)).toEqual({ maxCr: 2 });
    });

    it('keeps other fields', () => {
        expect(
            setFilterField({ tags: ['a'] }, 'sizes', { max: 'medium' })
        ).toEqual({ tags: ['a'], sizes: { max: 'medium' } });
    });

    it('removes a field and returns undefined when it was the last', () => {
        expect(
            setFilterField({ maxCr: 2 }, 'maxCr', undefined)
        ).toBeUndefined();
        expect(
            setFilterField({ maxCr: 2, movement: 'fly' }, 'maxCr', undefined)
        ).toEqual({ movement: 'fly' });
    });

    it('treats an empty array as removal', () => {
        expect(
            setFilterField({ conditions: ['prone'] }, 'conditions', [])
        ).toBeUndefined();
    });
});

describe('setSaveExtra', () => {
    const base: SaveResolution = {
        kind: 'save',
        ability: 'wisdom',
        onSuccess: 'none',
    };

    it('adds no keys for an empty patch', () => {
        expect(setSaveExtra(base, {})).toEqual(base);
        expect(Object.keys(setSaveExtra(base, {}))).toEqual(Object.keys(base));
    });

    it('sets and removes immunityAfterSave', () => {
        const withImm = setSaveExtra(base, {
            immunityAfterSave: { hours: 24 },
        });

        expect(withImm.immunityAfterSave).toEqual({ hours: 24 });
        expect(
            'immunityAfterSave' in
                setSaveExtra(withImm, { immunityAfterSave: undefined })
        ).toBe(false);
    });

    it('drops an empty saveModeIf list', () => {
        const withMode = setSaveExtra(base, {
            saveModeIf: [
                {
                    if: { type: 'targetCreatureType', types: ['plant'] },
                    mode: 'disadvantage',
                },
            ],
        } as never);

        expect('saveModeIf' in setSaveExtra(withMode, { saveModeIf: [] })).toBe(
            false
        );
    });
});
