import { describe, expect, it } from 'vitest';

import {
    planConversion,
    type PreparedConversion,
    type PreparedHero,
} from '@/lib/server/campaigns/rules-history/convert/plan';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import type { Reserve } from '@/lib/utils/rules/magic-layers/convert/types';

const spent = (used: number) => ({
    charges: { [MANA_KEY]: { used, rest: 'long' as const } },
});

const mana = (max: number): Reserve => ({
    kind: 'mana',
    max,
    refill: { rest: 'long' },
});

const slots: Reserve = {
    kind: 'slots',
    units: [{ key: '1', level: 1, value: 2, max: 4 }],
};

/** A hero going back to mana of `size`, having left a mana reserve of `left` */
function back(
    from: Reserve,
    { size, left, used }: { size: number; left: number; used: number }
) {
    const sheet = from.kind === 'slots' ? { slotsSpent: { '1': 2 } } : {};

    const resources = from.kind === 'slots' ? sheet : spent(used);

    const hero: PreparedHero = {
        id: 'h',
        name: 'Maya',
        level: 5,
        updatedAt: new Date(0),
        from,
        to: mana(size),
        known: [],
        resources,
        lastConvert: {
            from: 'mana',
            to: from.kind === 'slots' ? 'system' : 'health',
            before: spent(used),
            after: resources,
        },
        manaSize: left,
    };

    const side = (kind: 'system' | 'health' | 'mana') => ({
        kind,
        id: kind,
        mana: { name: '', color: '#000' },
    });

    const prepared: PreparedConversion = {
        before: {},
        from: side(from.kind === 'slots' ? 'system' : 'health'),
        to: side('mana'),
        kept: true,
        persists: true,
        inBattle: false,
        heroes: [hero],
    };

    const { view, writes } = planConversion(prepared);

    return {
        exact: view.heroes[0].exact,
        marks: writes[0].log.after,
    };
}

describe.each([
    ['slots', slots],
    ['no reserve', { kind: 'none' } as Reserve],
])('mana coming back after %s', (_, from) => {
    it('keeps the share in a bigger pool', () => {
        expect(back(from, { size: 270, left: 27, used: 13 })).toEqual({
            exact: false,
            marks: spent(130),
        });
    });

    it('does not empty the hero in a smaller pool', () => {
        expect(back(from, { size: 27, left: 270, used: 130 })).toEqual({
            exact: false,
            marks: spent(13),
        });
    });
});

describe('mana coming back to a pool of the same size', () => {
    it('is exact', () => {
        expect(back(slots, { size: 27, left: 27, used: 13 })).toEqual({
            exact: true,
            marks: spent(13),
        });
    });
});
