import { describe, expect, it } from 'vitest';

import {
    liveStrokeSchema,
    showEphemeralSchema,
    slideLayerSchema,
    slideLayersSchema,
} from '@/lib/schemas/campaign/show-layers';

const URL_ =
    'https://x.supabase.co/storage/v1/object/public/scene-slides/c1/o.webp';

const shape = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    kind: 'rect',
    color: 'gold',
    width: 'm',
    box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
    ...extra,
});

const drawing = (id: string, shapes: unknown[] = [], extra = {}) => ({
    id,
    type: 'drawing',
    start: 'auto',
    shapes,
    ...extra,
});

const overlay = (id: string, extra = {}) => ({
    id,
    type: 'image',
    start: 'manual',
    appear: 'fade',
    box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
    src: { kind: 'upload', url: URL_ },
    ...extra,
});

const ids = (n: number, prefix: string) =>
    Array.from(
        { length: n },
        (_, i) => `${prefix}${String(i).padStart(4, '0')}`
    );

describe('slide layers schema', () => {
    it('accepts the max and rejects max+1 layers', () => {
        const mk = (n: number) => ids(n, 'layer-').map((id) => drawing(id));

        expect(slideLayersSchema.safeParse(mk(24)).success).toBe(true);
        expect(slideLayersSchema.safeParse(mk(25)).success).toBe(false);
    });

    it('limits shapes per layer to 200', () => {
        const mk = (n: number) =>
            drawing(
                'layer-001',
                ids(n, 'shape-').map((id) => shape(id))
            );

        expect(slideLayerSchema.safeParse(mk(200)).success).toBe(true);
        expect(slideLayerSchema.safeParse(mk(201)).success).toBe(false);
    });

    it('limits stroke points to 512 and rejects odd pts', () => {
        const stroke = (n: number) =>
            drawing('layer-001', [
                {
                    id: 'shape-001',
                    kind: 'stroke',
                    color: 'gold',
                    width: 's',
                    pts: Array(n).fill(0.5),
                },
            ]);

        expect(slideLayerSchema.safeParse(stroke(1024)).success).toBe(true);
        expect(slideLayerSchema.safeParse(stroke(1026)).success).toBe(false);
        expect(slideLayerSchema.safeParse(stroke(11)).success).toBe(false);
    });

    it('limits text to 80 and the name to 40', () => {
        const text = (n: number) =>
            drawing('layer-001', [
                {
                    id: 'shape-001',
                    kind: 'text',
                    color: 'gold',
                    width: 's',
                    at: [0.1, 0.1],
                    size: 'm',
                    text: 'a'.repeat(n),
                },
            ]);

        expect(slideLayerSchema.safeParse(text(80)).success).toBe(true);
        expect(slideLayerSchema.safeParse(text(81)).success).toBe(false);
        expect(
            slideLayerSchema.safeParse(
                drawing('layer-001', [], { name: 'n'.repeat(40) })
            ).success
        ).toBe(true);
        expect(
            slideLayerSchema.safeParse(
                drawing('layer-001', [], { name: 'n'.repeat(41) })
            ).success
        ).toBe(false);
    });

    it('limits total points to 4000', () => {
        const stroke = (id: string, n: number) =>
            drawing(id, [
                {
                    id: 'shape-001',
                    kind: 'stroke',
                    color: 'gold',
                    width: 's',
                    pts: Array(n * 2).fill(0.5),
                },
            ]);

        const layers = (last: number) => [
            ...ids(7, 'layer-').map((id) => stroke(id, 500)),
            stroke('layer-last', last),
        ];

        expect(slideLayersSchema.safeParse(layers(500)).success).toBe(true);
        expect(slideLayersSchema.safeParse(layers(501)).success).toBe(false);
    });

    it('rejects layers over 48 KB', () => {
        const layers = ids(24, 'layer-').map((id) =>
            drawing(
                id,
                ids(20, 'shape-').map((s) => shape(s)),
                { name: 'n'.repeat(40) }
            )
        );

        expect(JSON.stringify(layers).length).toBeGreaterThan(48 * 1024);
        expect(slideLayersSchema.safeParse(layers).success).toBe(false);
    });

    it('rejects duplicate layer and shape ids', () => {
        expect(
            slideLayersSchema.safeParse([
                drawing('layer-001'),
                drawing('layer-001'),
            ]).success
        ).toBe(false);
        expect(
            slideLayerSchema.safeParse(
                drawing('layer-001', [shape('shape-001'), shape('shape-001')])
            ).success
        ).toBe(false);
    });

    it('rounds numbers to 4 decimals', () => {
        const r = slideLayerSchema.parse(
            overlay('layer-001', {
                box: { x: 0.123456, y: 0.2, w: 0.3, h: 0.3 },
            })
        );

        expect(r.type === 'image' && r.box.x).toBe(0.1235);
    });

    it('requires ref for content sources', () => {
        const bad = overlay('layer-001', {
            src: { kind: 'content', url: URL_ },
        });

        expect(slideLayerSchema.safeParse(bad).success).toBe(false);

        const ok = overlay('layer-001', {
            src: {
                kind: 'content',
                url: URL_,
                ref: { type: 'unit', id: 'u1' },
            },
        });

        expect(slideLayerSchema.safeParse(ok).success).toBe(true);
    });
});

describe('effect and reveal schema', () => {
    const zone = { shape: 'rect', box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } };

    const effect = (extra = {}) => ({
        id: 'layer-fx1',
        type: 'effect',
        start: 'auto',
        kind: 'fog',
        intensity: 2,
        ...extra,
    });

    const poly = (n: number) => ({
        shape: 'poly',
        pts: Array.from({ length: n * 2 }, (_, i) => (i % 7) / 10),
    });

    it('accepts an effect without a zone and with one', () => {
        expect(slideLayerSchema.safeParse(effect()).success).toBe(true);
        expect(slideLayerSchema.safeParse(effect({ zone })).success).toBe(true);
    });

    it('rejects an unknown kind and intensity 4', () => {
        expect(slideLayerSchema.safeParse(effect({ kind: 'hail' })).success).toBe(false);
        expect(slideLayerSchema.safeParse(effect({ intensity: 4 })).success).toBe(false);
    });

    it('limits poly points to 3..32', () => {
        expect(slideLayerSchema.safeParse(effect({ zone: poly(3) })).success).toBe(true);
        expect(slideLayerSchema.safeParse(effect({ zone: poly(32) })).success).toBe(true);
        expect(slideLayerSchema.safeParse(effect({ zone: poly(2) })).success).toBe(false);
        expect(slideLayerSchema.safeParse(effect({ zone: poly(33) })).success).toBe(false);
    });

    it('requires a zone on a reveal', () => {
        const reveal = { id: 'layer-rv1', type: 'reveal', start: 'auto', cover: 'dark' };

        expect(slideLayerSchema.safeParse(reveal).success).toBe(false);
        expect(slideLayerSchema.safeParse({ ...reveal, zone }).success).toBe(true);
    });
});

describe('live schemas', () => {
    const pts = (n: number) => Array.from({ length: n * 2 }, () => 0.5);

    it('caps a stored stroke at 256 points', () => {
        const stroke = (n: number) => ({ id: 'stroke-001', color: 'gold', width: 'm', pts: pts(n) });

        expect(liveStrokeSchema.safeParse(stroke(256)).success).toBe(true);
        expect(liveStrokeSchema.safeParse(stroke(257)).success).toBe(false);
    });

    it('caps an ephemeral chunk at 64 points', () => {
        const chunk = (n: number) => ({
            type: 'ink',
            slideId: 'slide-0001',
            strokeId: 'stroke-001',
            i: 0,
            mode: 'laser',
            color: 'ember',
            width: 'm',
            pts: pts(n),
        });

        expect(showEphemeralSchema.safeParse(chunk(64)).success).toBe(true);
        expect(showEphemeralSchema.safeParse(chunk(65)).success).toBe(false);
        expect(
            showEphemeralSchema.safeParse({ type: 'strike', slideId: 'slide-0001', layerId: 'layer-001' }).success
        ).toBe(true);
    });
});
