import { describe, expect, it, vi } from 'vitest';

import { ROOF_FALLBACK } from '@/lib/constants/terrain/settlement';
import { mockCtx } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import * as filter from '@/lib/utils/canvas/terrain/settlement/filter';
import { buildSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';

const make = (w: number, h: number) => {
    const rec = mockCtx(w, h, false);

    return { width: w, height: h, getContext: () => rec.ctx } as unknown as HTMLCanvasElement;
};

describe('buildSettlementTextures', () => {
    it('falls back to the flat colour when a roof image is missing', () => {
        const t = buildSettlementTextures(new Map(), mockCtx().ctx, make);

        expect(t.pat.slate).toBeNull();
        expect(t.avg.slate).toEqual([0x59, 0x61, 0x6b]);
        expect(ROOF_FALLBACK.slate).toBe('#59616b');
    });

    it('adjusts slate with saturate .4 / brightness 1.1 when ctx.filter is missing', () => {
        const spy = vi.spyOn(filter, 'colorAdjust');

        const img = { width: 4, height: 4 } as unknown as CanvasImageSource;

        const t = buildSettlementTextures(new Map([['roof-slate', img]]), mockCtx().ctx, make);

        expect(spy).toHaveBeenCalledWith(expect.anything(), 0.4, 1.1);
        expect(t.pat.slate).toBeTruthy();
        spy.mockRestore();
    });
});
