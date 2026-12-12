import { describe, expect, it } from 'vitest';

import { lookOf } from '../look';

import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';

describe('lookOf', () => {
    it('falls back to the default look', () => {
        expect(lookOf({})).toBe(DEFAULT_MAP_LOOK);
    });

    it('returns the maze look when set', () => {
        const look = { floor: 5, wall: 'brick' };

        expect(lookOf({ look })).toBe(look);
    });
});
