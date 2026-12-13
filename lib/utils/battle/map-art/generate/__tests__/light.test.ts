import { describe, expect, it } from 'vitest';

import { BIOMES } from '../biomes';
import { createDraft } from '../draft';
import { ambientFor, lightPass } from '../passes/light';
import { makeStamp } from '../place';
import { biomeOf, params, rngFor } from './helpers';

import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { stampDef } from '@/lib/constants/map-art/stamps';
import { ambientLevelOf } from '@/lib/utils/battle/map-art/dynamic-light';

const tint = (id: string) => AMBIENT_TINTS.find((t) => t.id === id)?.color;

const lampsFor = (asset: string, over = {}, n = 1) => {
    const def = stampDef(asset);

    if (!def) throw new Error(`unknown ${asset}`);

    const p = params(over);

    const d = createDraft({ cols: 40, rows: 40 });

    d.stamps = Array.from({ length: n }, (_, i) =>
        makeStamp(def, i % 40, Math.floor(i / 40), { id: `s-${i}`, rot: 0, flip: false })
    );
    lightPass(d, p, biomeOf(p), rngFor(p));

    return d;
};

describe('ambientFor', () => {
    it('is neutral by day', () => {
        expect(ambientFor(params(), BIOMES.forest)).toEqual({
            tint: tint('none'),
            darkness: 0,
        });
    });

    it('is dark at night with the night tint', () => {
        const a = ambientFor(params({ timeOfDay: 'night' }), BIOMES.forest);

        expect(a).toEqual({ tint: tint('night'), darkness: 0.75 });
    });

    it('uses the swamp tint at dusk in a swamp', () => {
        const a = ambientFor(params({ biome: 'swamp', timeOfDay: 'dusk' }), BIOMES.swamp);

        expect(a.tint).toBe(tint('swamp'));
    });

    it('lands the three times of day on none / dim / darkness', () => {
        const level = (timeOfDay: 'day' | 'dusk' | 'night') =>
            ambientLevelOf(ambientFor(params({ timeOfDay }), BIOMES.forest).darkness);

        expect([level('day'), level('dusk'), level('night')]).toEqual([
            undefined,
            'dim',
            'darkness',
        ]);
    });
});

describe('lightPass', () => {
    it('lights a campfire at its centre even by day', () => {
        const d = lampsFor('campfire');

        expect(d.lights).toHaveLength(1);
        expect(d.lights[0]).toMatchObject({ x: d.stamps[0].x, y: d.stamps[0].y });
    });

    it('lights a brazier only after dusk', () => {
        expect(lampsFor('brazier').lights).toHaveLength(0);
        expect(lampsFor('brazier', { timeOfDay: 'dusk' }).lights).toHaveLength(1);
    });

    it('ignores stamps that are no light sources', () => {
        expect(lampsFor('tree-oak', { timeOfDay: 'night' }).lights).toHaveLength(0);
    });

    it('caps the lights at the art limit', () => {
        expect(lampsFor('campfire', {}, 100).lights).toHaveLength(MAP_ART_LIMITS.lights);
    });
});
