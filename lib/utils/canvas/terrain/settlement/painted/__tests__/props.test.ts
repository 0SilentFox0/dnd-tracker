import { describe, expect, it } from 'vitest';

import { drawBoatStanding, drawDockStanding } from '../boats';
import { drawDecorStanding, drawTreeStanding } from '../props';
import { paintCtx } from './support';

import type { SDecor, STree } from '@/types/maps/terrain';

const TREE_SPECIES: STree['sp'][] = ['oak', 'birch', 'poplar', 'pine', 'willow', 'bush', 'fruit'];

const DECOR: SDecor['t'][] = ['well', 'hay', 'wheel', 'windmill', 'grave', 'sign', 'barrel', 'forge'];

const ys = (rec: ReturnType<typeof paintCtx>['rec']) => rec.calls.filter((c) => c.name === 'fill').length;

describe('painted props', () => {
    it('stands every tree species on a trunk, species differ', () => {
        const hashes = TREE_SPECIES.map((sp) => {
            const { p, rec } = paintCtx();

            drawTreeStanding(p, { id: 1, x: 50, y: 80, r: 10, sp, j: 0.4 });

            expect(ys(rec)).toBeGreaterThan(2);

            return rec.hash();
        });

        expect(new Set(hashes).size).toBe(TREE_SPECIES.length);
    });

    it('draws every prop kind without throwing', () => {
        for (const t of DECOR) {
            const { p, rec } = paintCtx();

            drawDecorStanding(p, { id: 1, t, x: 50, y: 80 });
            expect(rec.calls.length).toBeGreaterThan(0);
        }
    });

    it('a sailing ship paints sails above the hull; a rowboat has none', () => {
        const ship = paintCtx();

        drawBoatStanding(ship.p, { id: 1, x: 80, y: 80, a: 0.3, len: 40, ship: true });

        const row = paintCtx();

        drawBoatStanding(row.p, { id: 2, x: 80, y: 80, a: 0.3, len: 16 });

        expect(ys(ship.rec)).toBeGreaterThan(ys(row.rec));
        expect(ship.rec.calls.filter((c) => c.name === 'quadraticCurveTo').length).toBeGreaterThan(row.rec.calls.filter((c) => c.name === 'quadraticCurveTo').length);
    });

    it('the dock raises its deck over a flank', () => {
        const { p, rec } = paintCtx();

        drawDockStanding(p, { id: 1, a: [10, 50], b: [70, 50], w: 6.5 });

        const t = rec.calls.find((c) => c.name === 'translate');

        expect(t?.args).toEqual([0, -3.4]);
    });
});
