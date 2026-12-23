import { describe, expect, it } from 'vitest';

import {
    assertAttackRolls,
    assertSpellRolls,
} from '@/lib/utils/battle/validation/dice-checks';

const invalidDice = expect.objectContaining({ code: 'invalid_dice' });

const attack = (slots: number[], damageRolls: number[], targetCount = 1) =>
    assertAttackRolls(slots, { damageRolls, targetCount });

describe('dice checks', () => {
    it('attack: a roll off the die, a fraction, zero and a negative are refused', () => {
        for (const rolls of [[9], [2.5], [0], [-1]])
            expect(() => attack([8], rolls)).toThrow(invalidDice);
    });

    it('attack: more than a crit on every target is refused', () => {
        expect(() => attack([8], [1, 2, 3])).toThrow(invalidDice);
        expect(() => attack([6, 6], Array(13).fill(1), 3)).toThrow(invalidDice);
    });

    it('attack: a crit (doubled dice) and several targets pass', () => {
        expect(() => attack([8], [8, 7])).not.toThrow();
        expect(() => attack([6, 6], [1, 2, 3, 4, 5, 6], 3)).not.toThrow();
    });

    it('attack: every die is checked against its own slot of a mixed formula', () => {
        expect(() => attack([4, 12], [4, 12])).not.toThrow();
        expect(() => attack([4, 12], [12, 12])).toThrow(invalidDice);
        expect(() => attack([4, 12], [5, 12])).toThrow(invalidDice);
        expect(() => attack([4, 12], [4, 12, 5, 12])).toThrow(invalidDice);
        // sizes may not be borrowed from another set
        expect(() => attack([4, 12], [12, 12, 4, 4])).toThrow(invalidDice);
    });

    it('attack: dice of one set may come in any order', () => {
        expect(() => attack([4, 12], [12, 4])).not.toThrow();
    });

    it('attack without dice accepts none', () => {
        expect(() => attack([], [])).not.toThrow();
        expect(() => attack([], [3])).toThrow(invalidDice);
    });

    it('заклинання: кількість і грані мають збігатися з формулою', () => {
        expect(() =>
            assertSpellRolls({ count: 2, sides: 10 }, [10, 1])
        ).not.toThrow();
        expect(() =>
            assertSpellRolls({ count: 2, sides: 10 }, [11, 1])
        ).toThrow(expect.objectContaining({ code: 'invalid_dice' }));
        expect(() => assertSpellRolls({ count: 2, sides: 10 }, [5])).toThrow(
            expect.objectContaining({ code: 'invalid_dice' })
        );
        expect(() =>
            assertSpellRolls({ count: 2, sides: 10 }, [5, 5, 5])
        ).toThrow(expect.objectContaining({ code: 'invalid_dice' }));
    });

    it('заклинання без кубиків: кидків немає', () => {
        expect(() =>
            assertSpellRolls({ count: 0, sides: 6 }, [])
        ).not.toThrow();
        expect(() => assertSpellRolls({ count: 0, sides: 6 }, [3])).toThrow(
            expect.objectContaining({ code: 'invalid_dice' })
        );
    });
});
