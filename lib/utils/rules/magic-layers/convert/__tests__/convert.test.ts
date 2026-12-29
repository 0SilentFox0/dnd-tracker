import { describe, expect, it } from 'vitest';

import { convertMarks, spentOf } from '../convert';
import { marksOf, sameMarks, withMarks } from '../marks';
import type { MagicMarks, Reserve, ReserveUnit } from '../types';

import { copyKey, MANA_KEY, spellUseKey } from '@/lib/utils/battle/spell/pay/keys';
import { MANA_PRICES } from '@/lib/utils/rules/magic-layers/defaults';

const unit = (
    key: string | null,
    level: number,
    max: number
): ReserveUnit => ({ key, level, max, value: MANA_PRICES[level - 1] });

const slots: Reserve = {
    kind: 'slots',
    units: [unit('1', 1, 4), unit('2', 2, 3), unit('3', 3, 2)],
};

const mana: Reserve = { kind: 'mana', max: 270, refill: { rest: 'long' } };

const charged = (key: string, level: number, max: number): ReserveUnit => ({
    ...unit(key, level, max),
    refill: { rest: 'long' },
});

const charges: Reserve = {
    kind: 'charges',
    units: [charged(spellUseKey('a'), 1, 3), charged(spellUseKey('b'), 3, 3)],
};

const copies: Reserve = {
    kind: 'copies',
    units: [
        charged(copyKey(1, 'a'), 1, 4),
        charged(copyKey(3, 'b'), 3, 1),
        unit(null, 3, 1),
    ],
};

const spentSlots: MagicMarks = { slotsSpent: { '2': 1, '3': 2 } };

const spentMana: MagicMarks = {
    charges: { [MANA_KEY]: { used: 130, rest: 'long' } },
};

describe('convertMarks', () => {
    it('counts spent slots in mana and back', () => {
        expect(convertMarks(slots, mana, spentSlots)).toEqual(spentMana);
        expect(convertMarks(mana, slots, spentMana)).toEqual({
            slotsSpent: { '1': 1, '2': 2, '3': 1 },
        });
    });

    it.each([
        ['charges', charges],
        ['copies', copies],
    ])('never spends more in %s than was spent', (_, to) => {
        const marks = convertMarks(slots, to, spentSlots);

        const after = spentOf(to, marks);

        expect(after.spent * 270).toBeLessThanOrEqual(130 * after.total);

        for (const u of to.kind === 'none' || to.kind === 'mana'
            ? []
            : to.units)
            if (u.key)
                expect(marks.charges?.[u.key]?.used ?? 0).toBeLessThanOrEqual(
                    u.max
                );
    });

    it('counts pact slots and spends them', () => {
        const pact: Reserve = { kind: 'slots', units: [unit('pact', 3, 2)] };

        expect(
            convertMarks(pact, mana, { slotsSpent: { pact: 1 } })
        ).toEqual({ charges: { [MANA_KEY]: { used: 135, rest: 'long' } } });
        expect(
            convertMarks(mana, pact, {
                charges: { [MANA_KEY]: { used: 135, rest: 'long' } },
            })
        ).toEqual({ slotsSpent: { pact: 1 } });
    });

    it('keeps all spent as all spent and nothing as nothing', () => {
        const all: MagicMarks = { slotsSpent: { '1': 4, '2': 3, '3': 2 } };

        expect(convertMarks(slots, mana, all).charges?.[MANA_KEY].used).toBe(
            270
        );
        expect(convertMarks(slots, charges, all)).toEqual({
            charges: {
                [spellUseKey('a')]: { used: 3, rest: 'long' },
                [spellUseKey('b')]: { used: 3, rest: 'long' },
            },
        });
        expect(convertMarks(slots, mana, {})).toEqual({});
        expect(convertMarks(slots, charges, {})).toEqual({});
    });

    it('has no NaN for an empty reserve', () => {
        const empty: Reserve = { kind: 'mana', max: 0, refill: { rest: null } };

        const bare: Reserve = { kind: 'slots', units: [unit('1', 1, 0)] };

        for (const from of [empty, bare]) {
            expect(convertMarks(from, mana, spentMana)).toEqual({});
            expect(convertMarks(from, slots, spentMana)).toEqual({});
        }

        expect(convertMarks(slots, empty, spentSlots)).toEqual({});
        expect(convertMarks(slots, bare, spentSlots)).toEqual({});
    });

    it('cuts what was spent above a maximum that dropped', () => {
        expect(
            convertMarks(slots, mana, { slotsSpent: { '1': 9, '2': 9, '3': 9 } })
                .charges?.[MANA_KEY].used
        ).toBe(270);
    });

    it('keeps the marks when the new payment has no reserve', () => {
        expect(convertMarks(slots, { kind: 'none' }, spentSlots)).toBe(
            spentSlots
        );
    });

    it('takes the old marks of the new payment after one without a reserve', () => {
        const marks: MagicMarks = {
            slotsSpent: { '1': 9, '7': 1 },
            ...spentMana,
        };

        expect(convertMarks({ kind: 'none' }, slots, marks)).toEqual({
            slotsSpent: { '1': 4 },
        });
    });

    it('leaves the charges of features alone', () => {
        const feature = { used: 1, rest: 'short' as const };

        const sheet = {
            hp: 3,
            slotsSpent: { '2': 1, '3': 2 },
            charges: { 'feature:surge': feature },
        };

        const next = withMarks(
            sheet,
            convertMarks(slots, mana, marksOf(sheet))
        );

        expect(next).toEqual({
            hp: 3,
            charges: { 'feature:surge': feature, ...spentMana.charges },
        });
    });

    it('takes an empty mark for a missing one', () => {
        expect(sameMarks({ slotsSpent: {}, charges: {} }, {})).toBe(true);
        expect(sameMarks(spentSlots, {})).toBe(false);
    });

    it('never gains on random reserves', () => {
        let seed = 7;

        const next = (n: number) => {
            seed = (seed * 48271) % 2147483647;

            return seed % n;
        };

        const random = (): Reserve => {
            const kind = (['slots', 'mana', 'charges'] as const)[next(3)];

            if (kind === 'mana')
                return { kind, max: next(400), refill: { rest: 'long' } };

            return {
                kind,
                units: Array.from({ length: 1 + next(5) }, (_, i) =>
                    charged(`${i + 1}`, 1 + next(9), next(5))
                ),
            };
        };

        for (let i = 0; i < 300; i++) {
            const from = random();

            const marks: MagicMarks =
                from.kind === 'mana'
                    ? {
                          charges: {
                              [MANA_KEY]: { used: next(450), rest: 'long' },
                          },
                      }
                    : {
                          slotsSpent: Object.fromEntries(
                              [1, 2, 3, 4, 5].map((k) => [`${k}`, next(6)])
                          ),
                          charges: Object.fromEntries(
                              [1, 2, 3, 4, 5].map((k) => [
                                  `${k}`,
                                  { used: next(6), rest: 'long' as const },
                              ])
                          ),
                      };

            const to = random();

            const out = convertMarks(from, to, marks);

            const before = spentOf(from, marks);

            const after = spentOf(to, out);

            expect(after.spent * before.total).toBeLessThanOrEqual(
                before.spent * after.total
            );

            for (const n of [
                ...Object.values(out.slotsSpent ?? {}),
                ...Object.values(out.charges ?? {}).map((c) => c.used),
            ]) {
                expect(Number.isInteger(n)).toBe(true);
                expect(n).toBeGreaterThanOrEqual(0);
            }
        }
    });
});
