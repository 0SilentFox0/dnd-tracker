import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { generateWorldDetail } from '@/lib/utils/terrain/generate/world';
import { priorityFlood } from '@/lib/utils/terrain/generate/world/rivers';

const digest = (...parts: (Float32Array | Int32Array | string)[]) => {
    const hash = createHash('sha256');

    for (const part of parts) hash.update(typeof part === 'string' ? part : new Uint8Array(part.buffer, part.byteOffset, part.byteLength));

    return hash.digest('hex').slice(0, 16);
};

/** Worlds are kept as seeds: the same seed has to flood and flow as before. */
describe('world hydrology of recorded seeds', () => {
    it.each([1, 7, 42, 1234, 99991])(
        'seed %i',
        (seed) => {
            const { hydrology, rivers } = generateWorldDetail({ seed, size: { w: 1200, h: 800 }, style: 'color' });

            expect({ rivers: rivers.length, digest: digest(hydrology.fill, hydrology.dir, JSON.stringify(rivers)) }).toMatchSnapshot();
        },
        20_000
    );

    // flat ground is nothing but ties: the smaller cell floods first
    it('a flat island drains the same way', () => {
        const grid = { w: 9, h: 7 };

        const heights = new Float32Array(grid.w * grid.h).map((_, i) => {
            const x = i % grid.w;

            const y = Math.floor(i / grid.w);

            return x === 0 || y === 0 || x === grid.w - 1 || y === grid.h - 1 ? 0 : 0.9;
        });

        expect(Array.from(priorityFlood(heights, grid).dir).join()).toMatchSnapshot();
    });
});
