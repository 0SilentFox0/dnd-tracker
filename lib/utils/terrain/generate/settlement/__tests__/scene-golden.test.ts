import { describe, expect, it } from 'vitest';

import { goldenScene, hashOf } from '@/lib/utils/terrain/generate/settlement/__tests__/golden-scene';
import type { LocationGenParams } from '@/lib/utils/terrain/generate/settlement/params';

const SEEDS = [1, 7, 42, 513981024];

const CASES: Partial<LocationGenParams>[] = [
    { kind: 'hamlet', size: 'small' },
    { kind: 'hamlet', size: 'small', coast: true },
    { kind: 'village', size: 'medium', coast: true },
    { kind: 'village', size: 'medium', river: false },
    { kind: 'town', size: 'medium' },
    { kind: 'town', size: 'large', coast: true, wall: false },
    { kind: 'city', size: 'large', river: false },
    { kind: 'city', size: 'large', coast: true },
    { kind: 'capital', size: 'large', coast: true },
    { kind: 'capital', size: 'large', river: false, coast: true },
    { kind: 'village', size: 'small', terrainOnly: true, coast: true },
];

const PICTURES: [string, { w: number; h: number }][] = [
    ['the preview of the dialog', { w: 720, h: 514 }],
    ['a small one', { w: 1500, h: 1000 }],
    ['a square', { w: 4096, h: 4096 }],
    ['upright', { w: 2926, h: 4096 }],
    ['a strip', { w: 4096, h: 1365 }],
];

const settlements = (params: Partial<LocationGenParams>, size?: { w: number; h: number }) =>
    SEEDS.map((seed) => {
        const { scene, masks } = goldenScene(seed, params, size);

        return hashOf(JSON.stringify(scene), ...masks.data);
    }).join(' ');

/** The same seed and settings give the same settlement, to the last digit. */
describe('generateLocationScene golden', () => {
    it.each(CASES)('$kind $size, coast $coast, river $river, wall $wall', (params) => {
        expect(settlements(params)).toMatchSnapshot();
    });

    describe.each(PICTURES)('%s', (_, size) => {
        it.each([CASES[1], CASES[3], CASES[7]])('$kind $size, coast $coast, river $river', (params) => {
            expect(settlements(params, size)).toMatchSnapshot();
        });
    });
});
