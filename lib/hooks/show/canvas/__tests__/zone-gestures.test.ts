import { describe, expect, it } from 'vitest';

import {
    dragZone,
    effectLayer,
    polyAdd,
    polyClose,
    polyZone,
    revealLayer,
    type ZoneDraftState,
    type ZoneGesture,
    zoneRelease,
} from '../zone-gestures';

import { POLY_POINTS_MAX } from '@/lib/constants/show';
import type { Zone } from '@/types/show-layers';

const tri = [0.1, 0.1, 0.5, 0.1, 0.5, 0.5];

describe('polyAdd', () => {
    it('adds a point', () => {
        expect(polyAdd([], [0.2, 0.3], 0.01)).toEqual({
            pts: [0.2, 0.3],
            closed: false,
        });
    });

    it('closes at the first vertex with 3+ points only', () => {
        expect(polyAdd(tri, [0.102, 0.1], 0.01)).toEqual({
            pts: tri,
            closed: true,
        });
        expect(polyAdd([0.1, 0.1, 0.5, 0.1], [0.1, 0.1], 0.01).closed).toBe(
            false
        );
    });

    it('auto-closes at the point cap', () => {
        const pts = Array.from({ length: (POLY_POINTS_MAX - 1) * 2 }, (_, i) =>
            i % 2 ? 0.9 - i * 0.001 : 0.5 + i * 0.001
        );

        expect(polyAdd(pts, [0.9, 0.2], 0.001).closed).toBe(true);
    });

    it('measures the close tolerance in pixels on a wide frame', () => {
        const closeTol = 0.01;

        expect(polyAdd(tri, [0.1, 0.1 + 0.015], closeTol, 16 / 9).closed).toBe(true);
        expect(polyAdd(tri, [0.1, 0.1 + 0.015], closeTol, 1).closed).toBe(false);
    });

    it('ignores a repeated point', () => {
        expect(polyAdd([0.2, 0.2], [0.2, 0.2], 0.01).pts).toEqual([0.2, 0.2]);
    });
});

describe('zones', () => {
    it('polyZone is null below 3 points', () => {
        expect(polyZone([0.1, 0.1, 0.2, 0.2])).toBeNull();
        expect(polyZone(tri)).toEqual({ shape: 'poly', pts: tri });
    });

    it('dragZone is null below the minimum span', () => {
        const d: Extract<ZoneDraftState, { kind: 'drag' }> = {
            kind: 'drag',
            shape: 'rect',
            from: [0.1, 0.1],
            to: [0.105, 0.105],
            square: false,
        };

        expect(dragZone(d, 2)).toBeNull();
        expect(dragZone({ ...d, to: [0.4, 0.4] }, 2)?.shape).toBe('rect');
    });

    it('lightning drops its zone', () => {
        const zone: Zone = { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } };

        expect(effectLayer('lightning', zone)).not.toHaveProperty('zone');
        expect(effectLayer('fog', zone)).toHaveProperty('zone');
    });

    it('a whole-slide rain effect has intensity 2 and auto start', () => {
        expect(effectLayer('rain', undefined)).toMatchObject({
            type: 'effect',
            kind: 'rain',
            start: 'auto',
            intensity: 2,
        });
        expect(effectLayer('rain', undefined)).not.toHaveProperty('zone');
    });

    it('a reveal covers dark from the start', () => {
        expect(revealLayer({ shape: 'poly', pts: tri })).toMatchObject({
            type: 'reveal',
            start: 'auto',
            cover: 'dark',
        });
    });
});

describe('zoneRelease', () => {
    const g: ZoneGesture = {
        kind: 'zone',
        tool: 'zoneEffect',
        shape: 'rect',
        from: [0.1, 0.1],
        to: [0.5, 0.5],
        square: false,
    };

    const ctx = { aspect: 2, draft: null, closeTol: 0.01 };

    it('opens the picker at the centre of a drag', () => {
        const out = zoneRelease(g, true, ctx);

        const at = out && 'picker' in out ? out.picker.at : [];

        expect(at[0]).toBeCloseTo(0.3, 6);
        expect(at[1]).toBeCloseTo(0.3, 6);
    });

    it('a click with the effect tool opens a whole-slide picker', () => {
        expect(zoneRelease(g, false, ctx)).toEqual({ picker: { at: [0.5, 0.5] } });
    });

    it('a click with the reveal tool does nothing', () => {
        expect(zoneRelease({ ...g, tool: 'zoneReveal' }, false, ctx)).toBeNull();
    });

    it('poly clicks accumulate then close', () => {
        const poly: ZoneGesture = { ...g, shape: 'poly' };

        const first = zoneRelease({ ...poly, to: [0.1, 0.1] }, false, ctx);

        expect(first).toEqual({
            draft: { kind: 'poly', pts: [0.1, 0.1], cursor: null },
        });
        expect(
            zoneRelease(poly, false, {
                ...ctx,
                draft: { kind: 'poly', pts: tri, cursor: null },
            })
        ).toMatchObject({ draft: expect.anything() });
        expect(polyClose('zoneReveal', { kind: 'poly', pts: tri, cursor: null })).toMatchObject({
            layer: { type: 'reveal' },
        });
        expect(polyClose('zoneReveal', { kind: 'poly', pts: [0, 0], cursor: null })).toBeNull();
    });
});
