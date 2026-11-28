import { describe, expect, it } from 'vitest';

import {
    hazardChannelOf,
    hazardMaskCells,
    visibleHazardMask,
} from '../hazard-mask';

import type { TerrainCell } from '@/types/battle-grid';

const hazard = (
    type?: string,
    extra: Partial<TerrainCell> = {}
): TerrainCell => ({
    kind: 'hazard',
    ...(type ? { damage: { dice: '1d6', type } } : {}),
    ...extra,
});

describe('hazardChannelOf', () => {
    it('maps types to channels', () => {
        expect(hazardChannelOf(undefined)).toBe('fire');
        expect(hazardChannelOf('cold')).toBe('cold');
        expect(hazardChannelOf('radiant')).toBe('generic');
    });
});

describe('hazardMaskCells', () => {
    it('treats a hazard without a type as fire', () => {
        const { cells } = hazardMaskCells({ '1:2': hazard() });

        expect(cells).toEqual([
            { key: '1:2', col: 1, row: 2, channel: 'fire' },
        ]);
    });

    it('indexes generic types in first-seen order', () => {
        const { cells, genericTypes } = hazardMaskCells({
            '0:0': hazard('radiant'),
            '1:0': hazard('psychic'),
            '2:0': hazard('radiant'),
        });

        expect(genericTypes).toEqual(['radiant', 'psychic']);
        expect(cells.map((c) => c.genericIndex)).toEqual([0, 1, 0]);
    });

    it('shares the last index beyond four generic types', () => {
        const types = ['a', 'b', 'c', 'd', 'e'];

        const { cells, genericTypes } = hazardMaskCells(
            Object.fromEntries(types.map((t, i) => [`${i}:0`, hazard(t)]))
        );

        expect(genericTypes).toHaveLength(4);
        expect(cells[4].genericIndex).toBe(3);
    });

    it('excludes spell zones without damage and non-hazard kinds', () => {
        const { cells } = hazardMaskCells({
            '0:0': { kind: 'hazard', zoneId: 'z' },
            '1:0': { kind: 'wall' },
            '2:0': { kind: 'difficult' },
        });

        expect(cells).toEqual([]);
    });

    it('skips non-damaging timed spell zones', () => {
        const { cells } = hazardMaskCells({
            '0:0': { kind: 'hazard', zoneId: 'z', untilRound: 3 },
        });

        expect(cells).toEqual([]);
    });

    it('includes damaging zone cells', () => {
        const { cells } = hazardMaskCells({
            '0:0': {
                kind: 'hazard',
                zoneId: 'z',
                untilRound: 3,
                damage: { dice: '1d6', type: 'fire' },
            },
        });

        expect(cells).toHaveLength(1);
    });

    it('memoises per terrain object', () => {
        const terrain = { '0:0': hazard('fire') };

        expect(hazardMaskCells(terrain)).toBe(hazardMaskCells(terrain));
    });
});

describe('visibleHazardMask', () => {
    const mask = hazardMaskCells({
        '0:0': hazard('fire'),
        '1:0': hazard('acid'),
    });

    it('keeps everything without a visibility set', () => {
        expect(visibleHazardMask(mask, null)).toBe(mask);
    });

    it('drops fogged cells', () => {
        const { cells } = visibleHazardMask(mask, new Set(['1:0']));

        expect(cells.map((c) => c.key)).toEqual(['1:0']);
    });
});
