import { describe, expect, it } from 'vitest';

import { cachedArtScene } from '../scene-cache';

import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import type { BattleMapConfig } from '@/types/battle-grid';

const mapOf = (over: Partial<BattleMapConfig> = {}) =>
    ({ cols: 8, rows: 8, look: DEFAULT_MAP_LOOK, walls: ['1:1:e'], ...over }) as BattleMapConfig;

describe('cachedArtScene', () => {
    it('is null without a look', () => {
        expect(cachedArtScene(mapOf({ look: undefined }))).toBeNull();
    });

    it('keeps the scene across unrelated map changes', () => {
        const map = mapOf();

        const scene = cachedArtScene(map);

        expect(cachedArtScene({ ...map, terrain: {} })).toBe(scene);
    });

    it('rebuilds when walls or size change', () => {
        const map = mapOf();

        const scene = cachedArtScene(map);

        expect(cachedArtScene({ ...map, walls: ['2:2:e'] })).not.toBe(scene);
        expect(cachedArtScene({ ...map, cols: 9 })).not.toBe(scene);
    });
});
