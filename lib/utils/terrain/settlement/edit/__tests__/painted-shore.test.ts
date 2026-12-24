import { describe, expect, it } from 'vitest';

import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { bare, dry, OPT } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { dockFree, makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { paintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { shoreOf, waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { emptyLocationScene, emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene } from '@/types/terrain';

const s = bare(dry(emptySettlement({ w: 1400, h: 1000 }, 'seed')));

const LAKE = { x: 700, y: 500, r: 120 };

/** A round lake of the second material; one mask px is two units. */
function painted(id: string, mode: 'paint' | 'erase' = 'paint', set = createMaskSet(700, 500, 1)) {
    const scene: TerrainScene = { ...emptyLocationScene({ w: 2800, h: 2000 }, 1), settlement: s, materials: ['cobble', id] };

    paintDab(set, 1, { x: LAKE.x / 2, y: LAKE.y / 2, radius: LAKE.r / 2, softness: 0, strength: 1 }, mode);

    return { scene, set, shore: paintedShore(scene, set) };
}

const known = (shore: ReturnType<typeof paintedShore>) => {
    if (!shore) throw new Error('no painted water');

    return shore;
};

describe('paintedShore', () => {
    it.each(['water', 'deep-water', 'river', 'harbor-water'])('%s has a shore: negative in it, the distance outside', (id) => {
        const shore = known(painted(id).shore);

        expect(shore(700, 500)).toBeLessThan(-100);
        expect(Math.abs(shore(700, 500) + LAKE.r)).toBeLessThan(6);

        for (const [x, y] of [[700, 300], [900, 700], [100, 60], [1395, 995]]) {
            const real = Math.hypot(x - LAKE.x, y - LAKE.y) - LAKE.r;

            expect(Math.abs(shore(x, y) - real), `${x}:${y}`).toBeLessThan(6);
        }
    });

    it('other materials have none', () => {
        expect(painted('garden').shore).toBeNull();
        expect(waterD(s, 700, 500, painted('garden').shore)).toBeGreaterThan(1e8);
    });

    it('is computed again only when the water changes', () => {
        const { scene, set, shore } = painted('river');

        paintDab(set, 0, { x: 50, y: 50, radius: 20, softness: 0, strength: 1 }, 'paint');
        expect(paintedShore(scene, set)).toBe(shore);
        expect(painted('river', 'erase', set).shore).toBeNull();
    });
});

describe('building on painted water', () => {
    const { shore } = painted('river');

    it('a dock and a watermill stand at its shore', () => {
        expect(makeBundle(s, 'dock', 700, 360, OPT, { seed: 1 })).toBeNull();

        const dock = makeBundle(s, 'dock', 700, 360, OPT, { seed: 1, painted: shore });

        const { a, b } = dock?.docks[0] ?? { a: [0, 0], b: [0, 0] };

        expect(waterD(s, a[0], a[1], shore)).toBeGreaterThan(0);
        expect(waterD(s, b[0], b[1], shore)).toBeLessThan(-10);
        expect(Math.abs(a[0] - 700)).toBeLessThan(10);

        const mill = makeBundle(s, 'watermill', 830, 500, OPT, { seed: 1, painted: shore });

        expect(waterD(s, mill?.decor[0].x ?? 0, mill?.decor[0].y ?? 0, shore)).toBeLessThan(0);
        expect(shoreOf(s, 830, 500, shore)?.x).toBeCloseTo(820, -1);
    });

    it('a drawn dock gets its boat', () => {
        const rng = () => 0.5;

        expect(dockFree(s, [700, 370], [700, 420], rng).boats).toHaveLength(0);
        expect(dockFree(s, [700, 370], [700, 420], rng, shore).boats).toHaveLength(1);
    });

    it('a house and a tree do not', () => {
        for (const id of ['hs', 'tree'] as const) {
            const add = makeBundle(s, id, 700, 500, OPT, { seed: 1, painted: shore });

            if (!add) throw new Error(id);

            expect(validate(s, add), id).toBeNull();
            expect(validate(s, add, shore), id).toBe('water');
        }
    });
});
