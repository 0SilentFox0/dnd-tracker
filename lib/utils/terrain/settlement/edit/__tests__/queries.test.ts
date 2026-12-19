import { describe, expect, it } from 'vitest';

import { alpha, dry } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { nearRoad, roadDist, shoreOf, waterD } from '@/lib/utils/terrain/settlement/edit/queries';

describe('settlement queries', () => {
    const s = alpha();

    const mid = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

    it('waterD is negative on the river axis and positive far away', () => {
        expect(waterD(s, mid[0], mid[1])).toBeLessThan(0);

        let far = -1e9;

        for (let x = 20; x < s.w; x += 60) for (let y = 20; y < s.h; y += 60) far = Math.max(far, waterD(s, x, y));

        expect(far).toBeGreaterThan(50);
    });

    it('shoreOf lands on the bank', () => {
        let checked = 0;

        for (let x = 20; x < s.w; x += 70) {
            for (let y = 20; y < s.h; y += 70) {
                const d = waterD(s, x, y);

                if (d < 15 || d > 40) continue;

                const sh = shoreOf(s, x, y);

                expect(sh).not.toBeNull();
                expect(Math.abs(waterD(s, sh!.x, sh!.y))).toBeLessThan(1);

                checked++;
            }
        }

        expect(checked).toBeGreaterThan(0);
    });

    it('shoreOf is null without water', () => {
        expect(shoreOf(dry(s), 500, 500)).toBeNull();
    });

    it('nearRoad and roadDist agree on a road point', () => {
        const r = s.roads[0];

        const p = r.pts[Math.floor(r.pts.length / 2)];

        const nr = nearRoad(s, p[0], p[1], 30);

        expect(nr).not.toBeNull();
        expect(nr!.d).toBeLessThan(1);
        expect(roadDist(s, p[0], p[1])).toBeLessThan(0);
    });
});
