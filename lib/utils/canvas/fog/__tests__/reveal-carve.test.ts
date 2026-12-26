// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

import { fadeProgress, fogDprScale } from '../fog-canvas';
import { type At, carve, carveCloudCore, drawReveal } from '../reveal-carve';

import type { RevealShape } from '@/types/campaign/world';

const at: At = (x, y) => [x * 100, y * 100];

function fakeCtx() {
    const grad = { addColorStop: vi.fn() };

    return {
        beginPath: vi.fn(),
        arc: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        createRadialGradient: vi.fn(() => grad),
        grad,
        globalAlpha: 1,
        shadowBlur: -1,
    };
}

const asCtx = (c: ReturnType<typeof fakeCtx>) =>
    c as unknown as CanvasRenderingContext2D;

const point: RevealShape = { t: 'p', x: 0.5, y: 0.25 };

const segment: RevealShape = { t: 's', x1: 0, y1: 0, x2: 1, y2: 1 };

describe('carve', () => {
    it('fills a soft radial gradient for a point', () => {
        const c = fakeCtx();

        carve(asCtx(c), point, 40, at, 0.5);

        expect(c.globalAlpha).toBe(0.5);
        expect(c.arc).toHaveBeenCalledWith(50, 25, 40, 0, Math.PI * 2);
        expect(c.createRadialGradient).toHaveBeenCalledWith(
            50,
            25,
            30,
            50,
            25,
            40
        );
        expect(c.fill).toHaveBeenCalled();
    });

    it('strokes a segment with a blurred round cap and resets the blur', () => {
        const c = fakeCtx();

        carve(asCtx(c), segment, 20, at, 1);

        expect(c.moveTo).toHaveBeenCalledWith(0, 0);
        expect(c.lineTo).toHaveBeenCalledWith(100, 100);
        expect(c.stroke).toHaveBeenCalled();
        expect(c.shadowBlur).toBe(0);
    });
});

describe('carveCloudCore', () => {
    it('uses the shrunken core radius', () => {
        const c = fakeCtx();

        carveCloudCore(asCtx(c), point, 100, at, 1);

        expect(c.arc).toHaveBeenCalledWith(50, 25, 64, 0, Math.PI * 2);
        expect(c.createRadialGradient).not.toHaveBeenCalled();
    });
});

describe('drawReveal', () => {
    const base = { shapes: [point, segment], fresh: 1, radius: 10, at };

    it('draws settled shapes at full alpha and fresh ones at the eased alpha', () => {
        const alphas: number[] = [];

        drawReveal(
            asCtx(fakeCtx()),
            { ...base, progress: 0.5, smooth: true },
            (_ctx, _shape, _r, _at, alpha) => alphas.push(alpha)
        );

        expect(alphas).toEqual([1, 0.5]);
    });

    it('applies linear easing when not smooth and smoothstep when smooth', () => {
        const alphas: number[] = [];

        const draw = (smooth: boolean) =>
            drawReveal(
                asCtx(fakeCtx()),
                { ...base, fresh: 0, shapes: [point], progress: 0.25, smooth },
                (_c, _s, _r, _a, alpha) => alphas.push(alpha)
            );

        draw(false);
        draw(true);

        expect(alphas[0]).toBe(0.25);
        expect(alphas[1]).toBeCloseTo(0.15625);
    });

    it('draws nothing for a non-positive radius', () => {
        const spy = vi.fn();

        drawReveal(
            asCtx(fakeCtx()),
            { ...base, radius: 0, progress: 1, smooth: false },
            spy
        );

        expect(spy).not.toHaveBeenCalled();
    });
});

describe('fog-canvas helpers', () => {
    it('clamps fade progress to 0..1', () => {
        expect(fadeProgress(50, 100, 400)).toBe(0);
        expect(fadeProgress(300, 100, 400)).toBe(0.5);
        expect(fadeProgress(900, 100, 400)).toBe(1);
    });

    it('caps the device pixel ratio per caller', () => {
        const dpr = vi.spyOn(window, 'devicePixelRatio', 'get');

        dpr.mockReturnValue(3);
        expect(fogDprScale(2)).toBe(2);
        expect(fogDprScale(1.5)).toBe(1.5);
        dpr.mockReturnValue(1);
        expect(fogDprScale(2)).toBe(1);
        dpr.mockRestore();
    });
});
