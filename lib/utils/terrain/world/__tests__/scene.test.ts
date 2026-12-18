import { describe, expect, it } from 'vitest';

import { WORLD_CHANNELS, worldSlot } from '@/lib/constants/terrain/world-channels';
import { emptyScene } from '@/lib/utils/terrain/scene';
import {
    emptyWorldScene,
    isWorldChannelScene,
    normalizeWorldScene,
    worldMaskSet,
} from '@/lib/utils/terrain/world/scene';

describe('world scene', () => {
    it('builds an empty channel scene', () => {
        const s = emptyWorldScene({ w: 4096, h: 2731 }, 'color', 7);

        expect(s.materials).toEqual([...WORLD_CHANNELS]);
        expect(s.materials).toHaveLength(11);
        expect(s.mode).toBe('world');
        expect(s.fx).toEqual([]);
        expect(isWorldChannelScene(s)).toBe(true);
    });

    it('assigns channel slots', () => {
        expect(worldSlot('blizzard')).toEqual({ mask: 2, channel: 1 });
        expect(worldSlot('hell')).toEqual({ mask: 2, channel: 2 });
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

    it('returns a channel scene by reference', () => {
        const s = emptyWorldScene({ w: 100, h: 100 }, 'color', 1);

        expect(normalizeWorldScene(s)).toBe(s);
    });

    it('sizes the mask set', () => {
        const set = worldMaskSet({ w: 4096, h: 2731 });

        expect(set.data).toHaveLength(3);
        expect(set.w).toBe(1024);
    });
});
