import { describe, expect, it } from 'vitest';

import {
    hitLayer,
    imageRect,
    initialOverlayBox,
    resizeBox,
    toImagePoint,
    translateShape,
} from '@/lib/utils/show/layers/geometry';
import type { DrawShape, SlideLayer } from '@/types/show-layers';

const line = (
    id: string,
    pts: [number, number, number, number]
): DrawShape => ({
    id,
    kind: 'line',
    color: 'gold',
    width: 's',
    pts,
});

describe('imageRect', () => {
    it('contain letterboxes', () => {
        expect(
            imageRect(
                { width: 1000, height: 1000 },
                { width: 1600, height: 900 },
                'contain'
            )
        ).toEqual({ left: 0, top: 218.75, width: 1000, height: 562.5 });
    });

    it('cover follows the focus', () => {
        const box = { width: 1000, height: 1000 };

        const nat = { width: 1600, height: 900 };

        expect(
            imageRect(box, nat, 'cover', { x: 0, y: 0.5 })?.left
        ).toBeCloseTo(0);

        const r = imageRect(box, nat, 'cover', { x: 1, y: 0.5 });

        if (!r) throw new Error('rect');

        expect(r.left).toBeCloseTo(box.width - r.width);
    });

    it('returns null for zero sizes', () => {
        expect(
            imageRect(
                { width: 0, height: 10 },
                { width: 1, height: 1 },
                'contain'
            )
        ).toBeNull();
    });
});

describe('toImagePoint', () => {
    const frame = { left: 100, top: 50, width: 400, height: 200 };

    it('round-trips inside and clamps outside', () => {
        expect(toImagePoint({ x: 300, y: 150 }, frame)).toEqual([0.5, 0.5]);
        expect(toImagePoint({ x: 0, y: 999 }, frame)).toEqual([0, 1]);
    });
});

describe('hitLayer', () => {
    const aspect = 2;

    const layers: SlideLayer[] = [
        {
            id: 'layer-img',
            type: 'image',
            start: 'auto',
            appear: 'none',
            box: { x: 0.2, y: 0.2, w: 0.4, h: 0.4 },
            src: { kind: 'upload', url: 'https://x.co/a.webp' },
        },
        {
            id: 'layer-draw',
            type: 'drawing',
            start: 'auto',
            shapes: [line('shape-1', [0.2, 0.4, 0.6, 0.4])],
        },
    ];

    it('prefers the drawing over an overlay at the same point', () => {
        expect(hitLayer(layers, [0.4, 0.4], aspect, 0.01)).toEqual({
            layerId: 'layer-draw',
            shapeId: 'shape-1',
        });
    });

    it('falls back to the overlay', () => {
        expect(hitLayer(layers, [0.4, 0.55], aspect, 0.01)).toEqual({
            layerId: 'layer-img',
        });
    });

    it('hits near a thin line and misses far from it', () => {
        const only = [layers[1]];

        const frameW = 1000;

        const frameH = frameW / aspect;

        const near = [0.4, 0.4 + 2 / frameH] as [number, number];

        const far = [0.4, 0.4 + 20 / frameH] as [number, number];

        expect(hitLayer(only, near, aspect, 8 / frameW)).not.toBeNull();
        expect(hitLayer(only, far, aspect, 8 / frameW)).toBeNull();
    });
});

describe('box ops', () => {
    it('resizeBox with square keeps a square in px', () => {
        const aspect = 2;

        const b = resizeBox(
            { x: 0.1, y: 0.1, w: 0.2, h: 0.4 },
            'se',
            [0.5, 0.3],
            {
                square: true,
                aspect,
            }
        );

        expect(b.w * 1000).toBeCloseTo(b.h * (1000 / aspect));
        expect(b.x).toBe(0.1);
    });

    it('square resize stays inside the frame on a wide image', () => {
        const b = resizeBox({ x: 0.1, y: 0.2, w: 0.1, h: 0.1 }, 'se', [0.9, 0.3], {
            square: true,
            aspect: 3,
        });

        expect(b.y + b.h).toBeLessThanOrEqual(1);
        expect(b.h).toBeLessThanOrEqual(1);
        expect(b.x + b.w).toBeLessThanOrEqual(1);
    });

    it('translateShape clamps to the image', () => {
        const moved = translateShape(line('s1', [0.2, 0.2, 0.4, 0.4]), 5, 5);

        expect(moved).toMatchObject({ pts: [0.8, 0.8, 1, 1] });
    });

    it('initialOverlayBox is centred with w .3', () => {
        const b = initialOverlayBox(16 / 9, null);

        expect(b.w).toBe(0.3);
        expect(b.x + b.w / 2).toBeCloseTo(0.5);
        expect(b.y + b.h / 2).toBeCloseTo(0.5);
    });
});
