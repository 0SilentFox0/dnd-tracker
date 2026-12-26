import { describe, expect, it } from 'vitest';

import { DEFAULT_CURRENCY } from '@/lib/constants/characters/inventory';
import {
    formatCoins,
    gainCoins,
    returnCoins,
    spendCoins,
    toCopper,
} from '@/lib/utils/inventory/money';
import type { Purse } from '@/types/characters/inventory';

const p = (gp: number, sp: number, cp: number) => ({ gp, sp, cp });

describe('spendCoins', () => {
    it('pays with the named coin first', () => {
        expect(spendCoins(p(10, 5, 5), 3, 'gp')).toEqual(p(7, 5, 5));
    });

    it('uses smaller coins when the named coin runs out', () => {
        expect(spendCoins(p(0, 20, 0), 1, 'gp')).toEqual(p(0, 10, 0));
    });

    it('breaks the smallest bigger coin and returns change', () => {
        expect(spendCoins(p(1, 0, 0), 5, 'cp')).toEqual(p(0, 9, 5));
        expect(spendCoins(p(1, 1, 0), 5, 'cp')).toEqual(p(1, 0, 5));
    });

    it('returns null when total is not enough', () => {
        expect(spendCoins(p(0, 9, 9), 1, 'gp')).toBeNull();
    });

    it('never produces negative counts and preserves total', () => {
        const before = p(3, 7, 2);

        const after = spendCoins(before, 46, 'cp')!;

        expect(Object.values(after).every((n) => n >= 0)).toBe(true);
        expect(toCopper(after)).toBe(toCopper(before) - 46);
    });
});

describe('gainCoins / formatCoins', () => {
    it('adds without converting', () => {
        expect(gainCoins(p(1, 0, 0), 25, 'sp')).toEqual(p(1, 25, 0));
    });

    it('formats signed deltas', () => {
        expect(
            formatCoins(
                { gp: -50 },
                (c) => ({ gp: 'зм', sp: 'см', cp: 'мм' })[c]
            )
        ).toBe('−50 зм');
        expect(
            formatCoins(
                { gp: 1, cp: 5 },
                (c) => ({ gp: 'зм', sp: 'см', cp: 'мм' })[c]
            )
        ).toBe('+1 зм +5 мм');
    });
});

describe('returnCoins', () => {
    const paid = (before: Purse, after: Purse) =>
        p(before.gp - after.gp, before.sp - after.sp, before.cp - after.cp);

    it('undoes a payment coin by coin, change included', () => {
        const before = p(3, 0, 4);

        const after = spendCoins(before, 7, 'sp')!;

        expect(after).not.toEqual(before);
        expect(returnCoins(after, paid(before, after))).toEqual(before);
    });

    it('takes spent change from the other coins and keeps later gains', () => {
        expect(returnCoins(p(0, 0, 0), p(2, -5, 0))).toEqual(p(1, 5, 0));
        expect(returnCoins(p(4, 9, 1), p(2, -5, 0))).toEqual(p(6, 4, 1));
    });

    it('works by the 12/20 table', () =>
        expect(
            returnCoins(p(0, 0, 0), p(1, -15, 0), { gp: 240, sp: 12, cp: 1 })
        ).toEqual(p(0, 5, 0)));
});

describe('12/20 currency table', () => {
    const WFRP = { gp: 240, sp: 12, cp: 1 };

    it('converts to pence', () => expect(toCopper(p(1, 1, 1), WFRP)).toBe(253));

    it('breaks a gold crown into 12-table change', () =>
        expect(spendCoins(p(1, 0, 0), 1, 'sp', WFRP)).toEqual(p(0, 19, 0)));

    it('pays 5 shillings from a crown', () =>
        expect(spendCoins(p(1, 0, 0), 5, 'sp', WFRP)).toEqual(p(0, 15, 0)));

    it('returns null when short', () =>
        expect(spendCoins(p(0, 1, 0), 1, 'gp', WFRP)).toBeNull());

    it('zero amount changes nothing', () =>
        expect(spendCoins(p(1, 2, 3), 0, 'sp', WFRP)).toEqual(p(1, 2, 3)));

    it('default table is untouched', () =>
        expect(toCopper(p(1, 1, 1))).toBe(111));
});

describe('DEFAULT_CURRENCY', () => {
    it('keeps the d20 table and inventory labels', () => {
        expect(DEFAULT_CURRENCY.value).toEqual({ gp: 100, sp: 10, cp: 1 });
        expect(DEFAULT_CURRENCY.labelKeys.gp).toBe('inventory.coins.gp');
    });
});
