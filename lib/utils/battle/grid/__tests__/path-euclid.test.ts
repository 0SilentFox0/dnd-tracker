import { describe, expect, it } from 'vitest';

import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { pathTo, reachable } from '@/lib/utils/battle/grid/movement/path';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const mover = placed('m', { at: { x: 10, y: 10 }, side: 'ally' });

const open = testMap(21, 21);

const cost = (m: typeof open, ps = [mover], budget = 6) =>
    reachable(m, ps, mover, budget, { rules: DEFAULT_RULES });

describe('рух: евклідова відстань на квадратній сітці', () => {
    it('відкрита місцевість: клітинка досяжна, якщо відстань центрів <= рух', () => {
        const r = cost(open);

        const has = (dx: number, dy: number) => r.has(`${10 + dx}:${10 + dy}`);

        expect(has(6, 0)).toBe(true);
        expect(has(4, 4)).toBe(true);
        expect(has(5, 3)).toBe(true);
        expect(has(5, 4)).toBe(false);
        expect(has(6, 1)).toBe(false);
        expect(has(0, 0)).toBe(false);
        expect(r.get('14:14')).toBeCloseTo(Math.hypot(4, 4), 5);
    });

    it('зона не квадрат і не восьмикутник: кути відрізані', () => {
        const r = cost(open);

        expect(r.has('16:16')).toBe(false);
        expect(r.has('14:16')).toBe(false);
        expect(r.has('15:14')).toBe(false);
    });

    it('стіна з ворогів змушує обходити: ціна більша за пряму, шлях без стіни', () => {
        const wall = [8, 9, 10, 11, 12].map((y) =>
            placed(`w${y}`, { at: { x: 12, y } })
        );

        const r = cost(open, [mover, ...wall], 8);

        expect(r.has('12:10')).toBe(false);
        expect(r.get('14:10')!).toBeGreaterThan(4);

        const path = pathTo(open, [mover, ...wall], mover, { x: 14, y: 10 }, 8);

        expect(path?.at(-1)).toEqual({ x: 14, y: 10 });
        expect(path?.some((c) => c.x === 12 && c.y >= 8 && c.y <= 12)).toBe(
            false
        );
    });

    it('складна клітинка на прямій ламає пряму лінію: обхід кроками 1/√2', () => {
        const map = testMap(21, 21, {
            terrain: { '11:10': { kind: 'difficult' } },
        });

        const r = cost(map);

        expect(r.get('12:10')).toBeCloseTo(2 * Math.SQRT2, 5);
        expect(r.get('11:10')).toBe(2);
        expect(r.has('16:10')).toBe(false);
        expect(r.get('10:16')).toBeCloseTo(6, 5);
    });
});
