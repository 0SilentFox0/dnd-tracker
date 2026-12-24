import { describe, expect, it, vi } from 'vitest';

import { mockCtx } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { blurInto, canvasFilterSupported, colorAdjust } from '@/lib/utils/canvas/terrain/settlement/filter';
import * as blur from '@/lib/utils/terrain/world/blur';

describe('colorAdjust', () => {
    it('desaturates to the same luminance and keeps alpha', () => {
        const d = new Uint8ClampedArray([200, 100, 50, 180, 255, 255, 255, 255]);

        colorAdjust(d, 0, 1);

        const lum = 0.213 * 200 + 0.715 * 100 + 0.072 * 50;

        for (let i = 0; i < 3; i++) expect(Math.abs(d[i] - lum)).toBeLessThanOrEqual(2);

        expect(d[3]).toBe(180);
        expect([d[4], d[5], d[6]]).toEqual([255, 255, 255]);
    });
});

describe('blurInto', () => {
    it('uses ctx.filter when supported', () => {
        const dst = mockCtx(8, 8, true);

        const src = { width: 8, height: 8, getContext: () => mockCtx(8, 8).ctx } as unknown as HTMLCanvasElement;

        expect(canvasFilterSupported(dst.ctx)).toBe(true);
        blurInto(dst.ctx, src, 3, 0.5);
        expect(dst.sets.some((s) => s.prop === 'filter' && s.value === 'blur(3px)')).toBe(true);
    });

    it('falls back to the CPU blur without ctx.filter', () => {
        const spy = vi.spyOn(blur, 'gaussBlur');

        const dst = mockCtx(8, 8, false);

        const src = {
            width: 8,
            height: 8,
            getContext: () => mockCtx(8, 8).ctx,
        } as unknown as HTMLCanvasElement;

        vi.stubGlobal('OffscreenCanvas', class { getContext = () => mockCtx(8, 8).ctx; });

        expect(canvasFilterSupported(dst.ctx)).toBe(false);
        blurInto(dst.ctx, src, 3, 0.5);
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
        vi.unstubAllGlobals();
    });
});
