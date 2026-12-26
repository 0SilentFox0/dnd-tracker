import { describe, expect, it } from 'vitest';

import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { digestOf } from '@/lib/utils/canvas/__tests__/trace';
import { generateBattleTerrain } from '@/lib/utils/terrain/generate/battle';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { generateWorldDetail, randomWorldParams } from '@/lib/utils/terrain/generate/world';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { scatterCarpets } from '@/lib/utils/terrain/world/stamps/carpet-scatter';
import type { SettlementKind } from '@/types/maps/terrain';

/** 3 s alone, over the default 5 s when the full suite loads every core */
const WORLD_TIMEOUT_MS = 20_000;

const masksOf = (set: MaskSet) => [set.w, set.h, ...set.data.map(digestOf)];

describe('terrain generators: the same seed gives the same result', () => {
    for (const [seed, size, style, extra] of [
        [1, { w: 600, h: 400 }, 'color', undefined],
        [7, { w: 512, h: 512 }, 'ink', { worldScale: 2 }],
        [42, { w: 300, h: 700 }, 'color', { worldScale: 4, clouds: false }],
        [1234567, { w: 720, h: 480 }, 'color', { worldScale: 3, settlements: false }],
        [2 ** 31 - 1, { w: 130, h: 90 }, 'ink', { worldScale: 9 }],
    ] as const) {
        it(`world ${seed}, ${size.w}x${size.h}, ${style}, ${JSON.stringify(extra)}`, () => {
            const { scene, masks, heights, hydrology, rivers, grid } = generateWorldDetail({ seed, size, style, extra });

            const { stamps, paths, ...rest } = scene;

            expect({
                grid,
                masks: masksOf(masks),
                heights: digestOf(heights),
                hydrology: digestOf(hydrology),
                rivers: [rivers.length, digestOf(rivers)],
                paths: [paths.length, digestOf(paths)],
                stamps: [stamps.length, digestOf(stamps)],
                scene: digestOf(rest),
            }).toMatchSnapshot();

            const carpets = (['inkarnate', 'bright'] as const).map((tone) => {
                const made = scatterCarpets(masks, size, seed, style, { worldScale: scene.worldScale ?? 1, catalog: STAMP_CATALOG[style], tone });

                return [tone, made.length, digestOf(made)];
            });

            const auto = scatterAutoStamps(masks, size, seed, style, { worldScale: scene.worldScale ?? 1, look: 'painted' });

            expect({ carpets, auto: [auto.length, digestOf(auto)] }).toMatchSnapshot();
        }, WORLD_TIMEOUT_MS);
    }

    it('world with its own params', () => {
        const params = { ...randomWorldParams(5), rivers: 20, clouds: true, settlements: true };

        const { scene, masks } = generateWorldDetail({ seed: 5, size: { w: 400, h: 300 }, style: 'color', params });

        expect([masksOf(masks), digestOf(scene)]).toMatchSnapshot();
    });

    for (const kind of ['hamlet', 'village', 'town', 'city', 'capital'] as SettlementKind[]) {
        it(`settlement: ${kind}`, () => {
            const made = [
                { seedKey: '1', w: 1400, h: 1000, wall: true, river: true, coast: false },
                { seedKey: '7', w: 1000, h: 1300, wall: false, river: false, coast: true },
                { seedKey: 'oak', w: 1400, h: 1000, wall: true, river: true, coast: true },
                { seedKey: '99', w: 1800, h: 1200, wall: false, river: false, coast: false },
                { seedKey: '3', w: 1400, h: 1000, wall: true, river: true, coast: true, clear: true },
            ].map((o) => {
                const { settlement, nameParts } = generateSettlement({ ...o, kind });

                return [settlement.houses.length, settlement.roads.length, settlement.trees.length, settlement.nextId, nameParts, digestOf(settlement)];
            });

            expect(made).toMatchSnapshot();
        });
    }

    it('battle maps', () => {
        const made = ([['forest', 3, 'square'], ['snow', 8, 'hex'], ['swamp', 21, 'square']] as const).map(([biome, seed, grid]) => {
            const { scene, masks } = generateBattleTerrain({ seed, cols: 20, rows: 14, biome, grid });

            return [biome, masksOf(masks), digestOf(scene)];
        });

        expect(made).toMatchSnapshot();
    });
});
