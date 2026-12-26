import { describe, expect, it } from 'vitest';

import { classSaveKeys } from '@/systems/d20/rules/classes/saves';
import type { GameClassData } from '@/systems/d20/types/classes';

const entry = (savingThrows: GameClassData['savingThrows']) => ({
    class: { savingThrows } as GameClassData,
});

describe('classSaveKeys', () => {
    it('returns the saves of a single class in ability order', () =>
        expect(classSaveKeys([entry(['constitution', 'strength'])])).toEqual([
            'strength',
            'constitution',
        ]));

    it('takes only the first class in a multiclass', () =>
        expect(classSaveKeys([entry(['wisdom']), entry(['strength'])])).toEqual(
            ['wisdom']
        ));

    it('is empty without classes or with an unresolved class', () => {
        expect(classSaveKeys([])).toEqual([]);
        expect(classSaveKeys([{ class: null }])).toEqual([]);
    });
});
