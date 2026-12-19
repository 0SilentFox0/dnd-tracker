import { describe, expect, it } from 'vitest';

import { WORLD_CHANNELS, WORLD_MASK_COUNT, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import {
    emptyWorldScene,
    isWorldChannelScene,
    keepsWorldMasks,
    normalizeWorldScene,
    padWorldMasks,
    worldMaskSet,
} from '@/lib/utils/terrain/world/scene';

describe('world scene', () => {
    it('builds an empty channel scene', () => {
        const s = emptyWorldScene({ w: 4096, h: 2731 }, 'color', 7);

        expect(s.materials).toEqual([...WORLD_CHANNELS]);
        expect(s.materials).toHaveLength(29);
        expect(s.mode).toBe('world');
        expect(s.fx).toEqual([]);
        expect(isWorldChannelScene(s)).toBe(true);
    });

    it('assigns channel slots', () => {
        expect(worldSlot('lagoon')).toEqual({ mask: 3, channel: 3 });
        expect(worldSlot('badlands')).toEqual({ mask: 4, channel: 0 });
        expect(worldSlot('crystal')).toEqual({ mask: 5, channel: 0 });
        expect(worldSlot('blizzard')).toEqual({ mask: 2, channel: 1 });
        expect(worldSlot('hell')).toEqual({ mask: 2, channel: 2 });
    });

    it('places the new effects in mask 6 and upgrades 11/16/21-channel layouts in place', () => {
        expect(['fog', 'storm', 'sandstorm', 'arcane'].map((c) => worldSlot(c as 'fog'))).toEqual([
            { mask: 5, channel: 1 },
            { mask: 5, channel: 2 },
            { mask: 5, channel: 3 },
            { mask: 6, channel: 0 },
        ]);

        for (const n of [11, 16, 21]) {
            const old = emptyWorldScene({ w: 300, h: 200 }, 'color', 3);

            old.materials = WORLD_CHANNELS.slice(0, n) as never;
            expect(keepsWorldMasks(old)).toBe(true);
            expect(normalizeWorldScene(old).materials).toEqual([...WORLD_CHANNELS]);
        }
    });

    it('normalizes legacy scenes keeping symbols, roads and labels', () => {
        const old = emptyScene('world', { w: 300, h: 200 }, 'ink', 5, 'sea-deep');

        old.materials = ['sea-shallow', 'land'];
        old.stamps = [
            { t: 'mountain', v: 0, x: 1, y: 1, s: 1, r: 0 },
            { t: 'castle', v: 0, x: 2, y: 2, s: 1, r: 0 },
        ] as never;
        old.paths = [
            { kind: 'river', pts: [[0, 0]], w: 1 },
            { kind: 'road', pts: [[0, 0]], w: 1 },
        ];
        old.labels = [{ text: 'x' } as never];

        const n = normalizeWorldScene(old);

        expect(isWorldChannelScene(n)).toBe(true);
        expect(n.stamps.map((s) => s.t)).toEqual(['castle']);
        expect(n.paths.map((p) => p.kind)).toEqual(['road']);
        expect(n.labels).toHaveLength(1);
        expect(n.size).toEqual(old.size);
        expect(n.seed).toBe(5);
        expect(n.style).toBe('ink');
    });

    it('upgrades the 11-channel layout in place and pads the masks', () => {
        const old = emptyWorldScene({ w: 300, h: 200 }, 'color', 5);

        old.materials = old.materials.slice(0, 11);
        old.stamps = [{ t: 'mountain', v: 0, x: 1, y: 1, s: 1, r: 0 }] as never;

        const n = normalizeWorldScene(old);

        expect(n.materials).toEqual([...WORLD_CHANNELS]);
        expect(n.stamps).toEqual(old.stamps);
        expect(isWorldChannelScene(n)).toBe(true);
        expect(keepsWorldMasks(old)).toBe(true);
        expect(keepsWorldMasks(emptyScene('world', old.size, 'color', 1, 'grass'))).toBe(false);

        const set = createMaskSet(8, 8, 3);

        set.data[0][0] = 7;

        const padded = padWorldMasks(set);

        expect(padded.data).toHaveLength(8);
        expect(padded.data[0][0]).toBe(7);
        expect(padded.data[5]).toHaveLength(8 * 8 * 4);
    });

    it('upgrades the 16-channel layout in place and pads to 8 masks', () => {
        const old = emptyWorldScene({ w: 300, h: 200 }, 'color', 5);

        old.materials = old.materials.slice(0, 16);

        const n = normalizeWorldScene(old);

        expect(n.materials).toEqual([...WORLD_CHANNELS]);
        expect(keepsWorldMasks(old)).toBe(true);
        expect(padWorldMasks(createMaskSet(8, 8, 4)).data).toHaveLength(8);
    });

    it('returns a channel scene by reference', () => {
        const s = emptyWorldScene({ w: 100, h: 100 }, 'color', 1);

        expect(normalizeWorldScene(s)).toBe(s);
    });

    it('sizes the mask set', () => {
        const set = worldMaskSet({ w: 4096, h: 2731 });

        expect(set.data).toHaveLength(8);
        expect(set.w).toBe(1024);
    });

    it('appends hills and cloud to mask 6 and upgrades 21- and 25-channel layouts', () => {
        expect(WORLD_CHANNELS).toHaveLength(29);
        expect(worldSlot('hills')).toEqual({ mask: 6, channel: 1 });
        expect(worldSlot('cloud')).toEqual({ mask: 6, channel: 2 });

        for (const n of [21, 25]) {
            const old = emptyWorldScene({ w: 300, h: 200 }, 'color', 5);

            old.materials = WORLD_CHANNELS.slice(0, n) as never;

            expect(keepsWorldMasks(old)).toBe(true);
            expect(normalizeWorldScene(old).materials).toEqual([...WORLD_CHANNELS]);

            const padded = padWorldMasks(createMaskSet(8, 8, n === 25 ? 7 : 6));

            expect(padded.data).toHaveLength(8);
            expect(padded.data[6].every((v) => v === 0)).toBe(true);
        }
    });

    it('appends necrotic and cave after cloud and upgrades the 27-channel layout', () => {
        expect(WORLD_CHANNELS.slice(25)).toEqual(['hills', 'cloud', 'necrotic', 'cave']);
        expect(WORLD_MASK_COUNT).toBe(8);
        expect(worldSlot('necrotic')).toEqual({ mask: 6, channel: 3 });
        expect(worldSlot('cave')).toEqual({ mask: 7, channel: 0 });

        const old = emptyWorldScene({ w: 300, h: 200 }, 'color', 5);

        old.materials = WORLD_CHANNELS.slice(0, 27) as never;
        expect(keepsWorldMasks(old)).toBe(true);
        expect(normalizeWorldScene(old).materials).toEqual([...WORLD_CHANNELS]);

        const legacy = createMaskSet(8, 8, 7);

        legacy.data[6][3] = 99;

        const padded = padWorldMasks(legacy);

        expect(padded.data).toHaveLength(8);
        expect(padded.data[6][3]).toBe(99);
        expect(padded.data[7].every((v) => v === 0)).toBe(true);
        expect(padWorldMasks(padded).data).toHaveLength(8);
    });
});
