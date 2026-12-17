import { describe, expect, it } from 'vitest';

import { terrainTitle } from '../grid-style';

import type { TerrainCell } from '@/types/battle-grid';

const t = ((key: string) => key) as never;

const title = (cell: TerrainCell) => terrainTitle(t, cell, undefined, String);

describe('terrainTitle feature cells', () => {
    it('describes obscured and cover features', () => {
        expect(title({ kind: 'feature', obscured: true })).toBe('featureTitle.obscured');
        expect(title({ kind: 'feature', cover: 'half' })).toBe('featureTitle.halfCover');
        expect(title({ kind: 'feature', cover: 'threeQuarters' })).toBe(
            'featureTitle.threeQuartersCover'
        );
        expect(title({ kind: 'feature', obscured: true, cover: 'half' })).toBe(
            'featureTitle.obscured, featureTitle.halfCover'
        );
    });

    it('has no title for a bare feature', () => {
        expect(title({ kind: 'feature' })).toBeNull();
    });
});
