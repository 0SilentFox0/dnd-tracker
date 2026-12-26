import { describe, expect, it } from 'vitest';

import { alpha, bare, dry, OPT, walledTown } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { eraseAt } from '@/lib/utils/terrain/settlement/edit/erase';
import { commitPlacement } from '@/lib/utils/terrain/settlement/edit/gates';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { wallSegments } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, Settlement } from '@/types/maps/terrain';

const empty: Settlement = { ...bare(dry(alpha())), roads: [], trees: [] };

const wall = (s: Settlement) => commitPlacement(s, wallBundle(s, [300, 500], [700, 500]));

const road = (s: Settlement, pts: Pt[] = [[480, 300], [480, 700]]) => commitPlacement(s, roadBundle(s, pts, 'dirt'));

const ERASE = { trees: true, roads: false, fields: false };

describe('settlement gates', () => {
    it('a road over a wall and a wall over a road both make one gate at the crossing', () => {
        for (const s of [road(wall(empty)), wall(road(empty))]) {
            expect(s.ugates).toHaveLength(1);
            expect(s.ugates[0]).toMatchObject({ x: 480, y: 500 });
            expect(Math.abs(Math.sin(s.ugates[0].a))).toBeCloseTo(1, 2);
        }
    });

    it('the drawn wall leaves a gap for the gatehouse', () => {
        const near = (s: Settlement) => wallSegments(s).filter((w) => w.id > 0 && Math.min(w.a[0], w.b[0]) < 480 && Math.max(w.a[0], w.b[0]) > 480);

        expect(near(wall(empty))).toHaveLength(1);
        expect(near(road(wall(empty)))).toHaveLength(0);
    });

    it('no gate without a crossing, and a second road through the gate adds none', () => {
        expect(road(wall(empty), [[480, 100], [480, 400]]).ugates).toHaveLength(0);
        expect(road(road(wall(empty)), [[470, 300], [490, 700]]).ugates).toHaveLength(1);
    });

    it('a road out of a generated walled town gets a gate', () => {
        const s = dry(walledTown());

        const [i, p] = [...s.wallPoly!.entries()].find(([, q]) => s.gates.every((g) => Math.hypot(g.x - q[0], g.y - q[1]) > 60))!;

        const q = s.wallPoly![(i + 1) % s.wallPoly!.length];

        const m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

        const out: Pt = [m[0] + (m[0] - s.center[0]) * 0.2, m[1] + (m[1] - s.center[1]) * 0.2];

        const inside: Pt = [m[0] - (m[0] - s.center[0]) * 0.2, m[1] - (m[1] - s.center[1]) * 0.2];

        expect(road(s, [inside, out]).ugates).toHaveLength(1);
    });

    it('the gate item snaps to a wall, is refused away from it and next to another gate', () => {
        const s = wall(empty);

        const add = makeBundle(s, 'gate', 420, 520, OPT, { seed: 1 })!;

        expect(add.ugates[0]).toMatchObject({ x: 420, y: 500 });
        expect(validate(s, add)).toBeNull();

        const next = commitPlacement(s, add);

        expect(next.ugates).toHaveLength(1);
        expect(validate(next, makeBundle(next, 'gate', 430, 500, OPT, { seed: 1 })!)).toBe('occupied');
        expect(makeBundle(s, 'gate', 420, 800, OPT, { seed: 1 })).toBeNull();
    });

    it('erasing the gate keeps the wall and the road; erasing the wall takes the gate and its towers', () => {
        const s = road(wall(empty));

        const noGate = eraseAt(s, { x: 480, y: 500 }, 0.5, ERASE).next;

        expect(noGate.ugates).toHaveLength(0);
        expect(noGate.uwalls).toHaveLength(1);
        expect(noGate.roads).toHaveLength(1);

        const noWall = eraseAt(s, { x: 600, y: 500 }, 0.5, ERASE).next;

        expect(noWall).toMatchObject({ uwalls: [], ugates: [], utowers: [] });
        expect(noWall.roads).toHaveLength(1);
    });
});
