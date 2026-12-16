import { describe, expect, it } from 'vitest';

import type { ZoneSource } from '../types';
import { traceZone, zoneBox } from '../zone-path';

import { recordingContext } from '@/lib/utils/canvas/__tests__/recording-canvas';

const px = { width: 1000, height: 500 };

const trace = (zone: ZoneSource, origin = { x: 0, y: 0 }) => {
    const g = recordingContext();

    traceZone(g, zone, px, origin);

    return g.rec.args.map((c) => [c.method, ...c.args]);
};

describe('traceZone', () => {
    it('traces a rect minus the origin', () => {
        expect(
            trace(
                { shape: 'rect', box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } },
                { x: 100, y: 100 }
            )
        ).toEqual([['beginPath'], ['rect', 0, 0, 300, 200]]);
    });

    it('traces an ellipse in the middle of its box', () => {
        expect(
            trace({ shape: 'ellipse', box: { x: 0.1, y: 0.2, w: 0.2, h: 0.4 } })
        ).toEqual([
            ['beginPath'],
            ['ellipse', 200, 200, 100, 100, 0, 0, Math.PI * 2],
        ]);
    });

    it('traces a poly with moveTo, lineTo and closePath', () => {
        expect(
            trace(
                { shape: 'poly', pts: [0.1, 0.2, 0.5, 0.2, 0.3, 0.8] },
                { x: 100, y: 100 }
            )
        ).toEqual([
            ['beginPath'],
            ['moveTo', 0, 0],
            ['lineTo', 400, 0],
            ['lineTo', 200, 300],
            ['closePath'],
        ]);
    });
});

describe('zoneBox', () => {
    it('is the full box without a zone and the bbox for a poly', () => {
        expect(zoneBox(undefined)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
        expect(zoneBox({ shape: 'poly', pts: [0.1, 0.2, 0.5, 0.2, 0.3, 0.8] })).toEqual({
            x: 0.1,
            y: 0.2,
            w: 0.4,
            h: expect.closeTo(0.6, 6),
        });
    });
});
