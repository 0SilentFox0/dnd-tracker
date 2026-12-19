import { describe, expect, it } from 'vitest';

import { mockCtx, mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { STY } from '@/lib/utils/canvas/terrain/settlement/style';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';

const rk = [1, 2, 3] as [number, number, number];

describe('settlement painter smoke', () => {
    for (const st of ['c', 'p'] as const) {
        for (const kind of ['village', 'city'] as const) {
            it(`paints a ${kind} in style ${st} without throwing`, () => {
                const s = generateSettlement({ seedKey: 'smoke', kind, w: 1400, h: 1000, wall: true, river: true, coast: true }).settlement;

                const rec = mockCtx(1400, 1000);

                const pat = { setTransform() {} } as unknown as CanvasPattern;

                const p = {
                    c: rec.ctx,
                    st,
                    S: STY[st],
                    tex: {
                        biome: { 'savanna-grass-1': {} as CanvasImageSource, 'jungle-floor-2': {} as CanvasImageSource },
                        pat: { thatch: pat, slate: pat, lead: pat, stone: pat },
                        avg: { terracotta: rk, slate: rk, shingle: rk, thatch: rk, lead: rk, moss: rk, stone: rk },
                        roofSrc: {},
                    },
                    createCanvas: mockFactory().createCanvas,
                };

                paintBase(p, s);
                paintTop(p, s, {} as CanvasImageSource, 1);
                expect(rec.calls.length).toBeGreaterThan(1000);
            });
        }
    }
});
