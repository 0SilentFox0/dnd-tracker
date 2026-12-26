import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { drawLabels, LABEL_FONTS } from '@/lib/utils/canvas/terrain/world/labels';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainLabel } from '@/types/maps/terrain';

const T = { scale: 1, ox: 0, oy: 0, style: 'color' } as const;

function mockCtx() {
    const calls: { op: string; args: unknown[]; font: string }[] = [];

    const ctx = {
        font: '',
        lineWidth: 0,
        measureText: () => ({ width: 10 }),
    } as Record<string, unknown>;

    for (const op of ['save', 'restore', 'translate', 'rotate', 'strokeText', 'fillText']) {
        ctx[op] = (...args: unknown[]) => calls.push({ op, args, font: ctx.font as string });
    }

    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const label = (patch: Partial<TerrainLabel> = {}): TerrainLabel => ({ text: 'Ab', x: 0, y: 0, size: 20, ...patch });

describe('drawLabels', () => {
    it('strokes the halo before filling each glyph', () => {
        const { ctx, calls } = mockCtx();

        drawLabels(ctx, [label({ text: 'Abc' })], T);

        const text = calls.filter((c) => c.op === 'strokeText' || c.op === 'fillText');

        expect(text.filter((c) => c.op === 'strokeText')).toHaveLength(3);

        for (const glyph of ['A', 'b', 'c']) {
            const stroke = text.findIndex((c) => c.op === 'strokeText' && c.args[0] === glyph);

            const fill = text.findIndex((c) => c.op === 'fillText' && c.args[0] === glyph);

            expect(stroke).toBeGreaterThanOrEqual(0);
            expect(stroke).toBeLessThan(fill);
        }
    });

    it('sea labels use the italic face, others the small-caps face', () => {
        const sea = mockCtx();

        drawLabels(sea.ctx, [label({ kind: 'sea' })], T);
        expect(sea.calls.find((c) => c.op === 'fillText')?.font).toBe(LABEL_FONTS.sea.replace('{px}', '20'));
        expect(sea.calls.find((c) => c.op === 'fillText')?.font).toContain('italic');

        const region = mockCtx();

        drawLabels(region.ctx, [label()], T);
        expect(region.calls.find((c) => c.op === 'fillText')?.font).toContain('Cormorant SC');
    });

    it('spacing widens the run by spacing * px * (n - 1)', () => {
        const span = (spacing?: number) => {
            const { ctx, calls } = mockCtx();

            drawLabels(ctx, [label({ text: 'abcd', spacing })], T);

            const xs = calls.filter((c) => c.op === 'fillText').map((c) => c.args[1] as number);

            return xs[xs.length - 1] - xs[0];
        };

        expect(span(0.2) - span(0)).toBeCloseTo(0.2 * 20 * 3);
    });

    it('rotates only when r is set', () => {
        const turned = mockCtx();

        drawLabels(turned.ctx, [label({ r: 0.5 })], T);
        expect(turned.calls.find((c) => c.op === 'rotate')?.args).toEqual([0.5]);

        const flat = mockCtx();

        drawLabels(flat.ctx, [label()], T);
        expect(flat.calls.some((c) => c.op === 'rotate')).toBe(false);
    });

    it('maps scene coordinates through the view', () => {
        const { ctx, calls } = mockCtx();

        drawLabels(ctx, [label({ x: 100, y: 50 })], { scale: 2, ox: 20, oy: 10, style: 'ink' });
        expect(calls.find((c) => c.op === 'translate')?.args).toEqual([160, 80]);
    });
});

describe('label schema', () => {
    const scene = (labels: unknown[]) => ({ ...emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass'), labels });

    it('accepts a known kind and spacing, rejects an unknown kind', () => {
        expect(terrainSceneSchema.safeParse(scene([{ ...label(), kind: 'sea', spacing: 0.2 }])).success).toBe(true);
        expect(terrainSceneSchema.safeParse(scene([{ ...label(), kind: 'ocean' }])).success).toBe(false);
    });
});

describe('label styles by tone', () => {
    const fillOf = (tone: 'inkarnate' | 'bright', kind: TerrainLabel['kind']) => {
        const { ctx, calls } = mockCtx();

        let fill = '';

        Object.defineProperty(ctx, 'fillStyle', { set: (v: string) => (fill = v), get: () => fill });
        drawLabels(ctx, [label({ kind })], { ...T, tone });

        const at = calls.find((c) => c.op === 'fillText');

        return { font: at?.font ?? '', fill };
    };

    it('keeps the inkarnate faces and palette, city drawn like area', () => {
        expect(fillOf('inkarnate', 'city').font).toBe(fillOf('inkarnate', 'area').font);
        expect(fillOf('inkarnate', 'city').fill).toBe('rgb(237,227,199)');
        expect(fillOf('inkarnate', 'sea').font).toBe(LABEL_FONTS.sea.replace('{px}', '20'));
    });

    it('bright draws its own faces and ink colours per kind', () => {
        expect(fillOf('bright', 'region')).toEqual({ font: '700 20px "Cormorant SC"', fill: 'rgb(52,34,18)' });
        expect(fillOf('bright', 'sea')).toEqual({ font: '700 20px "Cormorant SC"', fill: 'rgb(28,52,100)' });
        expect(fillOf('bright', 'city')).toEqual({ font: 'italic 600 20px "Alegreya"', fill: 'rgb(176,28,22)' });
        expect(fillOf('bright', 'area')).toEqual({ font: 'italic 600 20px "Alegreya"', fill: 'rgb(34,104,52)' });
    });

    it('the label schema accepts the city kind', () => {
        expect(terrainSceneSchema.safeParse({ ...emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'ocean'), labels: [{ ...label(), kind: 'city' }] }).success).toBe(true);
    });
});
