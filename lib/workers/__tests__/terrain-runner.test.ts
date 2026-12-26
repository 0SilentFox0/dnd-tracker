import { describe, expect, it, vi } from 'vitest';

import { createTerrainRunner, transferOf } from '../terrain-runner';

import { buffersOf } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const params = {
    size: { w: 32, h: 32 },
    seed: 1,
    style: 'color',
    worldScale: 1,
    look: 'schematic',
    tone: 'inkarnate',
} as const;

function stubCanvas(webpType: string) {
    const drawn: { data: Uint8ClampedArray; w: number }[] = [];

    vi.stubGlobal(
        'ImageData',
        class {
            constructor(
                readonly data: Uint8ClampedArray,
                readonly width: number
            ) {}
        }
    );
    vi.stubGlobal(
        'OffscreenCanvas',
        class {
            getContext = () => ({
                putImageData: (image: { data: Uint8ClampedArray; width: number }) =>
                    drawn.push({ data: image.data, w: image.width }),
            });

            convertToBlob = async ({ type }: { type: string }) =>
                new Blob(['x'], { type: type === 'image/webp' ? webpType : type });
        }
    );

    return drawn;
}

describe('terrain runner', () => {
    it('refuses a tile update before it has any masks', () => {
        const runner = createTerrainRunner();

        expect(() => runner.run({ kind: 'scatter', update: { kind: 'tiles', tiles: [] }, params })).toThrow('without masks');
    });

    it.each([
        ['image/webp', 'image/webp'],
        ['image/png', 'image/jpeg'],
    ])('encodes; a browser that answers webp with %s gives %s', async (webpType, expected) => {
        const drawn = stubCanvas(webpType);

        const pixels = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]);

        const blob = await createTerrainRunner().run({ kind: 'encode', pixels, w: 2, h: 1, quality: 0.8 });

        expect((blob as Blob).type).toBe(expected);
        expect(drawn).toEqual([{ data: pixels, w: 2 }]);
    });

    it('gives away the buffers of a generated map and of the ground, and no others', () => {
        const runner = createTerrainRunner();

        const { masks } = generateWorld({ seed: 1, size: { w: 96, h: 64 }, style: 'color' });

        expect(transferOf({ scene: emptyWorldScene({ w: 96, h: 64 }, 'color', 1), masks })).toEqual(masks.data.map((m) => m.buffer));

        const made = runner.run({ kind: 'scatter', update: { kind: 'full', masks }, params });

        if (!made || !('ground' in made)) throw new Error('not a scatter');

        const given = transferOf(made);

        expect(made.ground.fields.some(Boolean)).toBe(true);
        expect(given).toHaveLength(buffersOf(made.stamps).length + made.ground.fields.filter(Boolean).length);

        structuredClone(made, { transfer: given });

        const again = runner.run({ kind: 'scatter', update: { kind: 'tiles', tiles: [] }, params });

        expect(again).toMatchObject({ ground: { fields: Array(12).fill(undefined) } });
        expect(runner.masks?.data.every((m) => m.byteLength > 0)).toBe(true);
    });
});
