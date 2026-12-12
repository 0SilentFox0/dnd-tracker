import { describe, expect, it } from 'vitest';

import { DEFAULT_MAZE_LOOK, lookOf } from '../look';

describe('lookOf', () => {
    it('falls back to the default look', () => {
        expect(lookOf({})).toBe(DEFAULT_MAZE_LOOK);
    });

    it('returns the maze look when set', () => {
        const look = { floor: 5, wall: 'brick' };

        expect(lookOf({ look })).toBe(look);
    });
});
