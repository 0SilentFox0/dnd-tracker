// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { createSlideFx } from '../slide-fx';
import type { ParticleKind, SlideFxEffect } from '../types';

import {
    isGradientCall,
    recordingContext,
} from '@/lib/utils/canvas/__tests__/recording-canvas';

const FRAMES = 120;

const KINDS: ParticleKind[] = ['fog', 'rain', 'snow', 'embers', 'smoke'];

const PUFFS_MAX = 16;

describe('slide fx frame budget', () => {
    it.each(KINDS)('%s: no shadow blur and bounded gradients', (kind) => {
        const g = recordingContext();

        const canvas = { getContext: () => g } as unknown as HTMLCanvasElement;

        const fx = createSlideFx(canvas, { density: 1, rand: () => 0.4 });

        fx.resize({ width: 1920, height: 1080 });

        const effect: SlideFxEffect = { id: 'a', kind, intensity: 3 };

        fx.set([effect]);
        fx.draw(1 / 30);
        g.rec.calls.length = 0;
        g.rec.blurs.length = 0;

        const gradientsPerFrame: number[] = [];

        for (let i = 0; i < FRAMES; i++) {
            const before = g.rec.calls.length;

            fx.draw(1 / 30);
            gradientsPerFrame.push(
                g.rec.calls.slice(before).filter(isGradientCall).length
            );
        }

        expect(g.rec.blurs.filter((b) => b > 0)).toEqual([]);

        if (kind !== 'rain' && kind !== 'snow')
            expect(Math.max(...gradientsPerFrame)).toBeLessThanOrEqual(PUFFS_MAX);
        else expect(Math.max(...gradientsPerFrame)).toBe(0);
    });
});
