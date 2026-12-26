import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

describe('casterSpellDice', () => {
    const homm = createMockParticipant();

    it('HOMM branch ignores castLevel', () => {
        expect(
            casterSpellDice(
                homm,
                { dice: 3, groupId: null, level: 1 },
                DEFAULT_RULES,
                5
            )
        ).toEqual(
            casterSpellDice(homm, { dice: 3, groupId: null }, DEFAULT_RULES)
        );
    });

    it('5e caster scales by the 5e dice', () => {
        const wizard = {
            ...homm,
            abilities: {
                ...homm.abilities,
                damageModel: '5e' as const,
                level: 5,
            },
        };

        expect(
            casterSpellDice(
                wizard,
                { dice: 8, groupId: null, level: 3, upcastDice: 1 },
                DEFAULT_RULES,
                4
            )
        ).toEqual({ count: 9, sides: 6 });
    });

    it('fixed dice ignore upcast in 5e while HOMM keeps its original formula', () => {
        const monster = {
            ...homm,
            abilities: {
                ...homm.abilities,
                damageModel: '5e' as const,
                level: 17,
            },
        };

        const spell = {
            dice: 2,
            groupId: null,
            level: 1,
            dieSides: 8,
            upcastDice: 2,
            fixedDice: true,
        };

        expect(casterSpellDice(monster, spell, DEFAULT_RULES, 5)).toEqual({
            count: 2,
            sides: 8,
        });
        expect(casterSpellDice(homm, spell, DEFAULT_RULES, 5)).toEqual(
            casterSpellDice(
                homm,
                { dice: 2, groupId: null, level: 1 },
                DEFAULT_RULES
            )
        );
    });

    it('fixed SRD cantrip dice do not scale for a CR 17 monster', () => {
        const monster = {
            ...homm,
            abilities: {
                ...homm.abilities,
                damageModel: '5e' as const,
                level: 17,
            },
        };

        expect(
            casterSpellDice(
                monster,
                {
                    dice: 1,
                    groupId: null,
                    level: 0,
                    dieSides: 10,
                    fixedDice: true,
                },
                DEFAULT_RULES
            )
        ).toEqual({ count: 1, sides: 10 });
    });
});
