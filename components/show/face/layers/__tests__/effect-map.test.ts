import { describe, expect, it } from 'vitest';

import { fxModeOf, particleEffects } from '../effect-map';

import type { SlideLayer } from '@/types/media/show-layers';

describe('fxModeOf', () => {
    const base = { reduced: false, running: false, animate: false };

    it('reduced always wins', () => {
        for (const variant of ['stage', 'canvas'] as const)
            expect(
                fxModeOf({ ...base, variant, reduced: true, running: true, animate: true })
            ).toBe('static');
    });

    it('stage follows running', () => {
        expect(fxModeOf({ ...base, variant: 'stage', running: true })).toBe('live');
        expect(fxModeOf({ ...base, variant: 'stage', animate: true })).toBe('frame');
    });

    it('canvas follows animate', () => {
        expect(fxModeOf({ ...base, variant: 'canvas', animate: true })).toBe('live');
        expect(fxModeOf({ ...base, variant: 'canvas', running: true })).toBe('frame');
    });
});

describe('particleEffects', () => {
    const eff = (id: string, kind: string, zone?: object) =>
        ({ id, type: 'effect', start: 'auto', kind, intensity: 2, zone }) as SlideLayer;

    it('skips darkness, lightning and non-effects and copies the zone', () => {
        const zone = { shape: 'rect', box: { x: 0, y: 0, w: 1, h: 1 } };

        const out = particleEffects([
            eff('a', 'darkness'),
            eff('b', 'lightning'),
            eff('c', 'snow', zone),
            { id: 'd', type: 'drawing', start: 'auto', shapes: [] },
        ]);

        expect(out).toEqual([{ id: 'c', kind: 'snow', intensity: 2, zone }]);
        expect(out[0].zone).not.toBe(zone);
    });
});
