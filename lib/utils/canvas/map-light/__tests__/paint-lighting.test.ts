import { describe, expect, it, vi } from 'vitest';

import { AMBIENT_DARKNESS, LIGHT_FALLOFF, type LitLight, paintLighting } from '../paint-lighting';

function fakeCtx() {
    const gradients: { stops: [number, string][] }[] = [];

    const ctx = {
        clearRect: vi.fn(),
        fillRect: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        clip: vi.fn(),
        createRadialGradient: vi.fn(() => {
            const g = { stops: [] as [number, string][], addColorStop: (t: number, c: string) => g.stops.push([t, c]) };

            gradients.push(g);

            return g;
        }),
    };

    return { ctx: ctx as unknown as CanvasRenderingContext2D, gradients };
}

const lit: LitLight = {
    light: { x: 2, y: 2, radius: 4, color: '#ffb347', intensity: 0.8, flicker: 0 },
    center: { x: 250, y: 250 },
    polygon: [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
        { x: 500, y: 500 },
    ],
};

const alphaOf = (color: string) => Number(/,([\d.e-]+)\)$/.exec(color)![1]);

describe('paintLighting falloff', () => {
    it('defines a monotonically decreasing curve ending at zero', () => {
        const weights = LIGHT_FALLOFF.map(([, w]) => w);

        expect(LIGHT_FALLOFF[0]).toEqual([0, 1]);
        expect(LIGHT_FALLOFF.at(-1)).toEqual([1, 0]);
        weights.slice(1).forEach((w, i) => expect(w).toBeLessThan(weights[i]));
    });

    it('feeds the same smooth stops to the hole layer and the glow layer', () => {
        const { ctx, gradients } = fakeCtx();

        paintLighting({ ctx, width: 500, height: 500, k: 1, unitsPerCell: 100, level: 'darkness', lit: [lit] });

        expect(gradients).toHaveLength(2);

        for (const { stops } of gradients) {
            expect(stops.length).toBeGreaterThan(2);
            expect(stops.map(([t]) => t)).toEqual(LIGHT_FALLOFF.map(([t]) => t));

            const alphas = stops.map(([, c]) => alphaOf(c));

            alphas.slice(1).forEach((a, i) => expect(a).toBeLessThan(alphas[i]));
            expect(alphas.at(-1)).toBe(0);
        }

        expect(alphaOf(gradients[0].stops[0][1])).toBeCloseTo(0.8);
    });

    it('paints nothing in bright light', () => {
        const { ctx, gradients } = fakeCtx();

        paintLighting({ ctx, width: 10, height: 10, k: 1, unitsPerCell: 100, level: 'bright', lit: [lit] });
        expect(gradients).toHaveLength(0);
    });
});

describe('AMBIENT_DARKNESS', () => {
    it('keeps darkness readable and strictly darker than dim', () => {
        expect(AMBIENT_DARKNESS.bright).toBe(0);
        expect(AMBIENT_DARKNESS.dim).toBeLessThan(AMBIENT_DARKNESS.darkness);
        expect(AMBIENT_DARKNESS.darkness).toBeLessThanOrEqual(0.65);
    });
});
