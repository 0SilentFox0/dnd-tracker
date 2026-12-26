import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { planRestBenefit } from '@/lib/server/characters/core/utility-cast/rest';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const sheet = { kind: 'sheetEffect' } as never;

const input = {
    sheet,
    spellId: 's',
    steps: 0,
    rules: DEFAULT_RULES,
    targets: [{ id: 'c1', maxHp: 10, sheetEffects: [] }],
};

describe('rest benefit of a cast', () => {
    it('gives back pact slots and short charges, not numbered slots', () => {
        expect(
            planRestBenefit(input).apply('c1', {
                hp: 3,
                slotsSpent: { '1': 2, pact: 1 },
                charges: {
                    short: { used: 1, rest: 'short' },
                    long: { used: 2, rest: 'long' },
                },
            })
        ).toEqual({
            hp: 3,
            slotsSpent: { '1': 2 },
            charges: { long: { used: 2, rest: 'long' } },
        });
    });

    it('a dead hero gets nothing', () => {
        const dead = { dead: true, slotsSpent: { pact: 1 } };

        expect(planRestBenefit(input).apply('c1', dead)).toEqual(dead);
    });
});
