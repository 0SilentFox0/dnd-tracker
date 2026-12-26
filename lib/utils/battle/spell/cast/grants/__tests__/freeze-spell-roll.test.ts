import { describe, expect, it } from 'vitest';

import { freezeSpellRoll } from '@/lib/utils/battle/spell/cast/grants/freeze-spell-roll';

const ability = (amount: unknown) => ({
    id: 'a',
    trigger: { event: 'effectExpired' },
    effects: [{ kind: 'dealDamage', amount, damageType: 'bludgeoning' }],
});

describe('freezeSpellRoll', () => {
    it('turns a full spellRoll into the cast dice string', () => {
        expect(freezeSpellRoll(ability({ spellRoll: 100 }), '4d6')).toEqual(
            ability('4d6')
        );
    });

    it('scales the dice count by the percentage', () => {
        expect(freezeSpellRoll(ability({ spellRoll: 50 }), '4d6')).toEqual(
            ability('2d6')
        );
    });

    it('leaves the value alone without cast dice or when nothing rounds to a die', () => {
        const a = ability({ spellRoll: 100 });

        expect(freezeSpellRoll(a, undefined)).toBe(a);
        expect(freezeSpellRoll(ability({ spellRoll: 10 }), '4d6')).toEqual(
            ability({ spellRoll: 10 })
        );
    });

    it('does not touch plain amounts', () => {
        expect(freezeSpellRoll(ability('10d6'), '4d6')).toEqual(ability('10d6'));
    });
});
