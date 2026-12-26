import { describe, expect, it } from 'vitest';

import {
    hitZone,
    layerZone,
    translateZone,
    zoneBounds,
    zoneClipPath,
    zoneSvgPath,
} from '@/lib/utils/show/layers/zones';
import type { Zone } from '@/types/media/show-layers';

const rect: Zone = { shape: 'rect', box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } };

const ellipse: Zone = { shape: 'ellipse', box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } };

const triangle: Zone = { shape: 'poly', pts: [0, 0, 1, 0, 0.5, 1] };

const notch: Zone = {
    shape: 'poly',
    pts: [0, 0, 1, 0, 1, 1, 0.5, 0.4, 0, 1],
};

describe('zoneClipPath', () => {
    it('builds inset, ellipse and polygon', () => {
        expect(zoneClipPath(rect)).toBe('inset(20% 60% 40% 10%)');
        expect(zoneClipPath(ellipse)).toBe('ellipse(15% 20% at 25% 40%)');
        expect(zoneClipPath(triangle)).toBe(
            'polygon(0% 0%, 100% 0%, 50% 100%)'
        );
    });
});

describe('hitZone', () => {
    it('rect', () => {
        expect(hitZone(rect, [0.2, 0.3])).toBe(true);
        expect(hitZone(rect, [0.5, 0.3])).toBe(false);
    });

    it('ellipse excludes the bbox corner', () => {
        expect(hitZone(ellipse, [0.25, 0.4])).toBe(true);
        expect(hitZone(ellipse, [0.11, 0.21])).toBe(false);
    });

    it('poly with a concave notch', () => {
        expect(hitZone(triangle, [0.5, 0.3])).toBe(true);
        expect(hitZone(triangle, [0.05, 0.9])).toBe(false);
        expect(hitZone(notch, [0.5, 0.2])).toBe(true);
        expect(hitZone(notch, [0.5, 0.8])).toBe(false);
        expect(hitZone(notch, [0.05, 0.9])).toBe(true);
    });
});

describe('translateZone', () => {
    it('clamps a rect at the right edge', () => {
        const z = translateZone(rect, 5, 0) as Extract<Zone, { box: unknown }>;

        expect(z.box.x).toBeCloseTo(0.7, 4);
        expect(z.box.y).toBe(0.2);
    });

    it('shifts a poly keeping its bbox in 0..1', () => {
        const small: Zone = { shape: 'poly', pts: [0.5, 0.5, 0.7, 0.5, 0.6, 0.7] };

        const moved = translateZone(small, 0.5, -1);

        const b = zoneBounds(moved);

        expect(b.x + b.w).toBeCloseTo(1, 4);
        expect(b.y).toBeCloseTo(0, 4);
        expect(b.w).toBeCloseTo(0.2, 4);
    });
});

describe('layerZone', () => {
    it('returns the zone of effect and reveal only', () => {
        expect(
            layerZone({ id: 'a', start: 'auto', type: 'reveal', zone: rect, cover: 'dark' })
        ).toBe(rect);
        expect(
            layerZone({ id: 'a', start: 'auto', type: 'drawing', shapes: [] })
        ).toBeUndefined();
    });
});

describe('zoneSvgPath', () => {
    const size = { w: 1000, h: 500 };

    it('rect walks the box in frame px', () => {
        const path = zoneSvgPath(
            { shape: 'rect', box: { x: 0.1, y: 0.2, w: 0.5, h: 0.25 } },
            size
        );

        expect(path.startsWith('M100 100')).toBe(true);
        expect(path).toBe('M100 100 H600 V225 H100 Z');
    });

    it('ellipse is drawn with arcs', () => {
        expect(zoneSvgPath(ellipse, size)).toContain('A');
    });

    it('poly with 3 points has 2 L and a Z', () => {
        const path = zoneSvgPath(
            { shape: 'poly', pts: [0.2, 0.2, 0.8, 0.2, 0.5, 0.9] },
            size
        );

        expect(path.match(/L/g)).toHaveLength(2);
        expect(path.endsWith('Z')).toBe(true);
    });

    it('edge coordinates bleed outside the frame', () => {
        const path = zoneSvgPath(
            { shape: 'rect', box: { x: 0, y: 0, w: 1, h: 1 } },
            size,
            20
        );

        expect(path).toBe('M-20 -20 H1020 V520 H-20 Z');
    });
});
