import { describe, expect, it } from 'vitest';

import { levelResetColumns } from '@/lib/server/characters/core/level-resets';
import { allLevelResets } from '@/lib/utils/rules/systems';

describe('allLevelResets', () => {
    it('a level-down resets no column (tree progress lives in its table)', () => {
        expect(levelResetColumns({ from: 3, to: 2 })).toEqual({});
    });

    it('only a level-down runs the parts', () => {
        const resets = [() => ({ experience: 0 })];

        expect(levelResetColumns({ from: 3, to: 2 }, resets)).toEqual({
            experience: 0,
        });
        expect(levelResetColumns({ from: 3, to: 3 }, resets)).toEqual({});
        expect(levelResetColumns({ from: 3, to: 4 }, resets)).toEqual({});
    });

    it('lists each reset once', () => {
        const resets = allLevelResets();

        expect(new Set(resets).size).toBe(resets.length);
    });
});
