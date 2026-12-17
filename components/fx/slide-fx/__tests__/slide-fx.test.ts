import { afterEach, describe, expect, it, vi } from 'vitest';

import { allocateParticles, createSlideFx, SLIDE_EFFECTS } from '../slide-fx';
import type { SlideFxEffect } from '../types';

import { recordingContext } from '@/lib/utils/canvas/__tests__/recording-canvas';

const size = { width: 1920, height: 1080 };

const small = { width: 400, height: 300 };

const rain = (id: string, extra: Partial<SlideFxEffect> = {}): SlideFxEffect => ({
    id,
    kind: 'rain',
    intensity: 3,
    ...extra,
});

function setup(density = 1) {
    const g = recordingContext();

    const canvas = { getContext: () => g } as unknown as HTMLCanvasElement;

    const fx = createSlideFx(canvas, { density, rand: () => 0.5 });

    fx.resize(size);

    return { g, fx };
}

afterEach(() => vi.restoreAllMocks());

describe('allocateParticles', () => {
    it('caps 24 full-slide rain layers at 600', () => {
        const effects = Array.from({ length: 24 }, (_, i) => rain(`fx-${i}`));

        const counts = allocateParticles(effects, size, 1);

        expect(counts.size).toBe(24);

        expect([...counts.values()].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(600);
    });

    it('caps the slide total of fog and smoke puffs at 48', () => {
        const effects: SlideFxEffect[] = Array.from({ length: 24 }, (_, i) => ({
            id: `fx-${i}`,
            kind: i % 2 ? 'fog' : 'smoke',
            intensity: 3,
        }));

        const counts = allocateParticles(effects, size, 1);

        expect([...counts.values()].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(48);
    });

    it('scales a zone by its area', () => {
        const full = allocateParticles([rain('a', { intensity: 2 })], small, 0.5).get('a') ?? 0;

        const quarter =
            allocateParticles(
                [
                    rain('a', {
                        intensity: 2,
                        zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
                    }),
                ],
                small,
                0.5
            ).get('a') ?? 0;

        expect(quarter).toBeGreaterThan(0);
        expect(quarter / full).toBeCloseTo(0.25, 1);
    });
});

describe('createSlideFx', () => {
    it('keeps a sim for the same id and params, recreates on intensity change, frees removed ids', () => {
        const create = vi.spyOn(SLIDE_EFFECTS.rain, 'create');

        const { fx } = setup();

        fx.set([rain('a', { intensity: 2 })]);
        fx.set([rain('a', { intensity: 2 })]);

        expect(create).toHaveBeenCalledTimes(1);

        fx.set([rain('a', { intensity: 3 })]);

        expect(create).toHaveBeenCalledTimes(2);
        expect(fx.particles()).toBeGreaterThan(0);

        fx.set([]);

        expect(fx.particles()).toBe(0);
    });

    it('keeps untouched sims when another effect is added at the same scale', () => {
        const create = vi.spyOn(SLIDE_EFFECTS.rain, 'create');

        const { fx } = setup(0.1);

        fx.set([rain('a', { intensity: 1 })]);
        fx.set([rain('a', { intensity: 1 }), rain('b', { intensity: 1 })]);

        expect(create).toHaveBeenCalledTimes(2);
    });

    it('clips a zoned effect: save, translate, clip, restore', () => {
        const { g, fx } = setup();

        fx.set([
            rain('a', { zone: { shape: 'rect', box: { x: 0.1, y: 0.1, w: 0.4, h: 0.4 } } }),
        ]);
        g.rec.calls.length = 0;
        fx.draw(0.016);

        const order = g.rec.calls.filter((c) =>
            ['save', 'translate', 'clip', 'restore'].includes(c)
        );

        expect(order).toEqual(['save', 'translate', 'clip', 'restore']);
    });

    it('does not clip a whole-slide effect', () => {
        const { g, fx } = setup();

        fx.set([rain('a')]);
        g.rec.calls.length = 0;
        fx.draw(0.016);

        expect(g.rec.calls).not.toContain('clip');
        expect(g.rec.calls).not.toContain('translate');
    });

    it('resize rebuilds sims at the new size', () => {
        const create = vi.spyOn(SLIDE_EFFECTS.rain, 'create');

        const { fx } = setup();

        fx.set([rain('a')]);
        fx.resize({ width: 800, height: 450 });

        expect(create).toHaveBeenCalledTimes(2);
    });
});
