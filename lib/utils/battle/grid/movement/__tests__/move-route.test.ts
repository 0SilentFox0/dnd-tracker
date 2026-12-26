import { describe, expect, it } from 'vitest';

import { moveRoutes } from '../move-route';
import { pathTo } from '../path';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { hexCenter } from '@/lib/utils/battle/grid/hex';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 8,
    rows: 3,
    background: null,
    opacity: 0.3,
};

function at(position: GridPoint) {
    const p = createMockParticipant();

    return { ...p, battleData: { ...p.battleData, position } };
}

describe('moveRoutes', () => {
    it('дає центри клітинок від старої до нової', () => {
        const before = at({ x: 0, y: 0 });

        const after = at({ x: 3, y: 0 });

        const route = moveRoutes(map, [before], [after]).get(
            before.basicInfo.id
        );

        expect(route).toHaveLength(4);
        expect(route?.[0]?.cx).toBeLessThan(route?.[3]?.cx ?? 0);
    });

    it('hex: точки маршруту — hexCenter клітинок шляху, той самий шлях, що в pathTo', () => {
        const hex: BattleMapConfig = { ...map, gridType: 'hex' };

        const before = at({ x: 0, y: 0 });

        const after = at({ x: 3, y: 1 });

        const route = moveRoutes(hex, [before], [after]).get(
            before.basicInfo.id
        );

        const cells = pathTo(hex, [before], before, { x: 3, y: 1 }, 200) ?? [];

        const expected = [{ x: 0, y: 0 }, ...cells].map((c) => hexCenter(c));

        expect(cells.length).toBeGreaterThan(0);
        expect(route).toEqual(expected.map(({ x, y }) => ({ cx: x, cy: y })));
    });

    it('square: центри клітинок як раніше', () => {
        const before = at({ x: 0, y: 0 });

        const route = moveRoutes(map, [before], [at({ x: 2, y: 0 })]).get(
            before.basicInfo.id
        );

        expect(route).toEqual(
            [0.5, 1.5, 2.5].map((k) => ({ cx: k * UNIT, cy: 0.5 * UNIT }))
        );
    });

    it('без зміни клітинки маршруту немає', () => {
        const p = at({ x: 1, y: 1 });

        expect(moveRoutes(map, [p], [p]).size).toBe(0);
    });

    it('новий учасник не має маршруту', () => {
        expect(moveRoutes(map, [], [at({ x: 1, y: 1 })]).size).toBe(0);
    });

    describe('the cost of the glide on a map of 128x128', () => {
        const SIZE = 128;

        const wallAt = (x: number, gap: number) =>
            Array.from({ length: SIZE }, (_, y) => y)
                .filter((y) => y !== gap)
                .map((y) => `${x}:${y}`);

        function glide(opts: {
            from: GridPoint;
            to: GridPoint;
            gridSize?: number;
            blocked?: string[];
            gridType?: BattleMapConfig['gridType'];
            movers?: number;
        }) {
            const { from, to, gridSize = 1, blocked, gridType } = opts;

            let asked = 0;

            const big: BattleMapConfig = {
                ...map,
                cols: SIZE,
                rows: SIZE,
                gridType,
                get blocked() {
                    asked++;

                    return blocked;
                },
            };

            const team = (position: GridPoint) =>
                Array.from({ length: opts.movers ?? 1 }, (_, i) => {
                    const p = at({ x: position.x, y: position.y + 3 * i });

                    return {
                        ...p,
                        basicInfo: { ...p.basicInfo, id: `p${i}` },
                        combatStats: { ...p.combatStats, gridSize },
                    };
                });

            const routes = moveRoutes(big, team(from), team(to));

            return { asked, route: routes.get('p0') ?? [] };
        }

        it.each([
            ['square', 1],
            ['square', 2],
            ['hex', 1],
        ] as const)(
            'a clear way on a %s grid, size %i, looks only at its own cells',
            (gridType, gridSize) => {
                const { asked, route } = glide({
                    from: { x: 60, y: 60 },
                    to: { x: 63, y: 61 },
                    gridSize,
                    gridType,
                });

                expect(route).toHaveLength(4);
                expect(asked).toBeLessThan(60);
            }
        );

        it.each(['square', 'hex'] as const)(
            'a wall on the way of a %s grid is walked around near the token',
            (gridType) => {
                const { asked, route } = glide({
                    from: { x: 60, y: 60 },
                    to: { x: 64, y: 60 },
                    blocked: wallAt(62, 57),
                    gridType,
                });

                expect(route.length).toBeGreaterThan(5);
                expect(asked).toBeLessThan(700);
            }
        );

        it.each(['square', 'hex'] as const)(
            'a token put behind a closed wall of a %s grid slides straight and does not search the whole map',
            (gridType) => {
                const { asked, route } = glide({
                    from: { x: 4, y: 4 },
                    to: { x: 120, y: 120 },
                    blocked: wallAt(62, -1),
                    gridType,
                });

                expect(route).toHaveLength(2);
                expect(asked).toBeLessThan(3000);
            }
        );

        it('twenty tokens moved at once share the same limit', () => {
            const { asked } = glide({
                from: { x: 4, y: 4 },
                to: { x: 120, y: 4 },
                blocked: wallAt(62, -1),
                movers: 20,
            });

            expect(asked).toBeLessThan(6000);
        });
    });
});
