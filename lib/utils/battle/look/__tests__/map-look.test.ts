import { describe, expect, it } from 'vitest';

import { mapLookOf } from '../map-look';

import type { MapLook } from '@/types/battle-grid';

const a: MapLook = { floor: 1, wall: 'stone' };

const b: MapLook = { floor: 2, wall: 'stone' };

const maze = (look?: MapLook) => ({
    walls: [],
    exit: null,
    difficulty: 'easy' as const,
    teleports: [],
    fog: [],
    marks: {},
    dark: false,
    look,
});

describe('mapLookOf', () => {
    it('prefers map.look over maze.look', () => {
        expect(mapLookOf({ look: a, maze: maze(b) })).toBe(a);
    });

    it('falls back to the legacy maze look', () => {
        expect(mapLookOf({ maze: maze(b) })).toBe(b);
    });

    it('is undefined when neither is set', () => {
        expect(mapLookOf({})).toBeUndefined();
        expect(mapLookOf({ maze: maze() })).toBeUndefined();
    });
});
