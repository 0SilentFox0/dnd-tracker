import { describe, expect, it } from 'vitest';

import { isPlayable,MAX_ATTEMPTS } from '../index';
import { COLS, make, ROWS } from './helpers';

import { GEN_BIOMES } from '@/lib/utils/battle/map-art/generate/types';

describe('battle generator playability', () => {
    it('every square map is connected and found within the attempt budget', () => {
        for (const biome of GEN_BIOMES)
            for (let seed = 1; seed <= 6; seed++) {
                const r = make(seed * 7, biome);

                expect(r.attempts).toBeLessThanOrEqual(MAX_ATTEMPTS);
                expect(r.playable, `${biome} ${seed}`).toBe(true);
                expect(isPlayable(r.scene, r.masks, 'square')).toBe(true);
            }
    }, 20_000); // biomes x 6 seeds runs ~2.2 s alone, over the 5 s default under CPU load

    it('hex maps are connected too and carry no square walls', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const r = make(seed, 'meadow', 'hex');

            expect(r.playable).toBe(true);
            expect(r.scene.battle?.walls).toEqual({});
            expect(r.scene.battle?.cols).toBe(COLS);
            expect(r.scene.battle?.rows).toBe(ROWS);
        }
    });

    it('always stays within 16 materials and 16px masks', () => {
        const r = make(3);

        expect(r.scene.materials.length).toBeLessThanOrEqual(16);
        expect(r.masks.w).toBe(COLS * 16);
        expect(r.masks.h).toBe(ROWS * 16);
    });
});
