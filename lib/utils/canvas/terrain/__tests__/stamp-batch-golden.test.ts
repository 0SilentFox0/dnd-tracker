// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { stampVariants } from '@/lib/constants/terrain/stamps';
import { digestOf } from '@/lib/utils/canvas/__tests__/trace';
import { type AutoStampEntry, packAutoStamps } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { buildStampBatch, createStampCache } from '@/lib/utils/canvas/terrain/stamps/batch';
import { mulberry32 } from '@/lib/utils/common/rng';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

const SIZE = { w: 4096, h: 2731 };

const HAND = ['castle', 'city', 'tree', 'pine', 'mountain', 'hill', 'wm-castle', 'wm-forest-clump'];

const CARPET = ['tree', 'pine', 'mountain', 'hill', 'wm-tree-broadleaf'];

const picture = (i: number) => ({ width: 60 + ((i * 37) % 200), height: 50 + ((i * 53) % 180) }) as unknown as TexImageSource;

const files = [...new Set([...HAND, ...CARPET].flatMap((c) => stampVariants('color', c)))];

/** The last picture is still loading. */
const images = new Map(files.slice(0, -1).map((file, i) => [file, picture(i)]));

const ground = {
    tint: (x: number, y: number): [number, number, number] => [x / 5000, y / 3000, 0.4],
    snow: (x: number) => (x < 500 ? 1 : 0),
    desert: (x: number) => (x > 3600 ? 1 : 0),
    version: 1,
};

function mapOf(seed: number, hand: number, auto: number) {
    const rnd = mulberry32(seed);

    // whole numbers of y make equal rows, whose order must hold too
    const place = () => ({ x: rnd() * SIZE.w, y: Math.floor(rnd() * 900) * 3 });

    const stamps = Array.from({ length: hand }, (): TerrainStamp => ({ t: HAND[Math.floor(rnd() * HAND.length)], v: Math.floor(rnd() * 9), ...place(), s: 0.2 + rnd(), r: rnd(), ...(rnd() < 0.3 && { f: true as const }), ...(rnd() < 0.2 && { hue: 60 }) }));

    const entries = Array.from({ length: auto }, (): AutoStampEntry => {
        const name = files[Math.floor(rnd() * files.length)];

        const kind = rnd();

        if (kind < 0.1) return { name, ...place(), w: 30, h: 40 };

        return { name, ...place(), w: 0, h: 0, k: 0.1 + rnd() * 0.3, f: rnd() < 0.5 ? 1 : 0, ...(kind < 0.9 && { tint: [rnd(), rnd(), rnd()], grade: rnd() < 0.5 ? 0.4 : undefined }) };
    });

    return { stamps, auto: packAutoStamps(entries) };
}

describe('the instances of a map', () => {
    beforeEach(() => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => new Proxy({}, { get: () => () => undefined, set: () => true }) as never);
    });

    afterEach(() => vi.restoreAllMocks());

    const scenes: [string, TerrainScene][] = [
        ['painted', { ...emptyWorldScene(SIZE, 'color', 3), stampLook: 'painted' }],
        ['bright', { ...emptyWorldScene(SIZE, 'color', 3), stampLook: 'painted', atlasTone: 'bright' }],
        ['schematic', { ...emptyWorldScene(SIZE, 'color', 3), stampLook: 'schematic' }],
    ];

    it.each(scenes)('%s: rows, their order and the pictures stay as they are', (_, scene) => {
        const cache = createStampCache();

        const { stamps, auto } = mapOf(11, 400, 6000);

        const extra = mapOf(12, 60, 0).stamps;

        const steps = [stamps, [...stamps, ...extra], stamps.filter((s, i) => i % 3 > 0), [], [...extra, ...stamps]];

        expect(
            steps.map((list) => {
                const { data, count, atlas } = buildStampBatch(scene, list, images, auto, ground, cache);

                return [count, digestOf(data), digestOf([...atlas.entries])];
            })
        ).toMatchSnapshot();
    });
});
