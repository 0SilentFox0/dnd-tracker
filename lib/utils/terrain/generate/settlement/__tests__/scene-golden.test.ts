import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCATION_PARAMS, type LocationGenParams, NAME_PARTS } from '@/lib/utils/terrain/generate/settlement/params';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';

const NAMES = {
    prefix: Array.from({ length: NAME_PARTS.prefix }, (_, i) => `P${i}`),
    suffix: Array.from({ length: NAME_PARTS.suffix }, (_, i) => `s${i}`),
    subtitle: 'sub',
};

const SEEDS = [1, 7, 42, 513981024];

const CASES: Partial<LocationGenParams>[] = [
    { kind: 'hamlet', size: 'small' },
    { kind: 'village', size: 'medium', coast: true },
    { kind: 'town', size: 'medium' },
    { kind: 'town', size: 'large', coast: true, wall: false },
    { kind: 'city', size: 'large', river: false },
    { kind: 'capital', size: 'large', coast: true },
    { kind: 'capital', size: 'large', river: false, coast: true },
    { kind: 'village', size: 'small', terrainOnly: true, coast: true },
];

/** The same seed and settings give the same settlement, to the last digit. */
describe('generateLocationScene golden', () => {
    it.each(CASES)('$kind $size, coast $coast, river $river, wall $wall', (params) => {
        const hashes = SEEDS.map((seed) => {
            const { scene, masks } = generateLocationScene({ seed, size: { w: 4096, h: 2926 }, style: 'color' }, { ...DEFAULT_LOCATION_PARAMS, ...params }, NAMES);

            return createHash('sha1').update(JSON.stringify(scene)).update(masks.data[0]).digest('hex').slice(0, 12);
        });

        expect(hashes.join(' ')).toMatchSnapshot();
    });
});
