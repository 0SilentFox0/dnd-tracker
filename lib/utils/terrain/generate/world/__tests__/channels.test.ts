import { describe, expect, it } from 'vitest';

import { generateWorldDetail } from '@/lib/utils/terrain/generate/world';
import { readChannel } from '@/lib/utils/terrain/world/blur';
import { isWorldChannelScene } from '@/lib/utils/terrain/world/scene';

const world = generateWorldDetail({ seed: 7, size: { w: 1536, h: 1024 }, style: 'color' });

const { scene, masks } = world;

const land = readChannel(masks, 'land');

const forest = readChannel(masks, 'forest');

describe('world generator channels', () => {
    it('is a channel scene with a plausible land share', () => {
        expect(isWorldChannelScene(scene)).toBe(true);
        expect(masks.data).toHaveLength(7);

        const share = land.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0) / land.length;

        expect(share).toBeGreaterThan(0.2);
        expect(share).toBeLessThan(0.8);
    });

    it('has forest and mountains, and forest never grows on water', () => {
        expect(forest.some((v) => v > 0)).toBe(true);
        expect(readChannel(masks, 'mount').some((v) => v > 0)).toBe(true);

        for (let i = 0; i < land.length; i++) {
            if (land[i] === 0 && forest[i] > 0) throw new Error(`forest on water at ${i}`);
        }
    });

    it('writes the new grounds only on land and never glowmoss or crystal', () => {
        for (const c of ['badlands', 'ash', 'steppe'] as const) {
            const ch = readChannel(masks, c);

            for (let i = 0; i < land.length; i++) if (ch[i] > 0 && land[i] === 0) throw new Error(`${c} on water at ${i}`);
        }

        expect(readChannel(masks, 'glowmoss').every((v) => v === 0)).toBe(true);
        expect(readChannel(masks, 'crystal').every((v) => v === 0)).toBe(true);
    });

    it('blizzard never exceeds snow', () => {
        const snow = readChannel(masks, 'snow');

        const blizzard = readChannel(masks, 'blizzard');

        let over = 0;

        for (let i = 0; i < snow.length; i++) if (blizzard[i] > snow[i]) over++;

        expect(over).toBe(0);
    });

    it('rivers are stroke paths that start on land and leave land intact', () => {
        const river = scene.paths.find((p) => p.kind === 'river' && p.pts.length > 4);

        expect(river).toBeDefined();

        const [x, y] = river?.pts[0] ?? [0, 0];

        const px = Math.min(masks.w - 1, Math.floor((x / scene.size.w) * masks.w));

        const py = Math.min(masks.h - 1, Math.floor((y / scene.size.h) * masks.h));

        expect(land[py * masks.w + px]).toBeGreaterThanOrEqual(0.5);
    });

    it('keeps only volcano stamps when settlements are off', () => {
        const off = generateWorldDetail({ seed: 7, size: { w: 1536, h: 1024 }, style: 'color', extra: { settlements: false } }).scene;

        expect(off.stamps.every((s) => s.t === 'volcano')).toBe(true);
    });
});
