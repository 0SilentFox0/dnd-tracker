import { describe, expect, it } from 'vitest';

import { slotsSpentAfterCast } from '../cast-spend';

const slots = (current: Record<string, number>, max = 4) =>
    Object.fromEntries(
        Object.entries(current).map(([k, c]) => [k, { max, current: c }])
    );

describe('slotsSpentAfterCast', () => {
    it('adds nothing when no slot changed', () => {
        const s = slots({ '1': 3 });

        expect(slotsSpentAfterCast(s, s, {})).toEqual({});
    });

    it('records a level 1 slot', () => {
        expect(
            slotsSpentAfterCast(slots({ '1': 3 }), slots({ '1': 2 }), {})
        ).toEqual({ '1': 1 });
    });

    it('records the pact slot', () => {
        const pact = (current: number) => ({
            pact: { max: 2, current, level: 3 },
        });

        expect(slotsSpentAfterCast(pact(2), pact(1), {})).toEqual({ pact: 1 });
    });

    it('accumulates onto already spent slots', () => {
        expect(
            slotsSpentAfterCast(slots({ '1': 2 }), slots({ '1': 1 }), {
                '1': 2,
                '2': 1,
            })
        ).toEqual({ '1': 3, '2': 1 });
    });
});
