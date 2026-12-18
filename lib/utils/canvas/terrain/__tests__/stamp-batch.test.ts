// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { buildStampBatch, STAMP_STRIDE } from '../stamp-batch';

import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/auto-entries';
import { emptyScene } from '@/lib/utils/terrain/scene';

const scene = emptyScene('world', { w: 1536, h: 1536 }, 'color', 1, 'ocean');

const img = { width: 10, height: 10 } as unknown as TexImageSource;

describe('buildStampBatch with auto stamps', () => {
    it('sorts auto entries by y and skips those without an image', () => {
        const batch = buildStampBatch(scene, [], new Map([['auto:tree:0', img]]), [
            { name: 'auto:tree:0', x: 5, y: 50, w: 4, h: 4 },
            { name: 'auto:tree:0', x: 6, y: 20, w: 4, h: 4 },
            { name: 'auto:pine:1', x: 7, y: 10, w: 4, h: 4 },
        ]);

        expect(batch.count).toBe(2);
        expect(batch.data[1]).toBe(20);
        expect(batch.data[STAMP_STRIDE + 1]).toBe(50);
    });
});

describe('autoStampEntries', () => {
    it('sizes in ref px and anchors mountains lower than the origin', () => {
        const [m, t] = autoStampEntries(
            [
                { kind: 'mount', v: 1, x: 10, y: 100, s: 1 },
                { kind: 'tree', v: 2, x: 10, y: 100, s: 1 },
            ],
            { w: 1536, h: 1536 },
            'color',
        );

        expect(m).toMatchObject({ name: 'auto:mount:1', w: 70, h: 56 });
        expect(m.y).toBeCloseTo(100 + 5.6);
        expect(t).toMatchObject({ name: 'auto:tree:2', y: 100, w: 26 });
    });
});
