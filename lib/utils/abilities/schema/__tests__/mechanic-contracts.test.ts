import { describe, expect, it } from 'vitest';

import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const check = {
    kind: 'check',
    dice: '1d20',
    bonus: 2,
    atLeast: 15,
    success: [{ kind: 'extraTurn' }],
};

const ability = (over: object) => ({
    id: 'a',
    name: 'Courage',
    trigger: { event: 'turnStart' },
    effects: [check],
    ...over,
});

const errorsOf = (over: object) =>
    AbilitySchema.safeParse(ability(over)).error?.issues.map((i) => i.message) ??
    [];

describe('check and extraTurn schemas', () => {
    it('accepts a check with a nested extra turn', () => {
        expect(errorsOf({})).toEqual([]);
    });

    it.each([
        [
            { effects: [{ ...check, success: [] }] },
            'abilities.validation.checkEmpty',
        ],
        [
            { trigger: { event: 'attack', phase: 'before', role: 'attacker' } },
            'abilities.validation.checkTrigger',
        ],
        [
            { trigger: { event: 'turnEnd' } },
            'abilities.validation.checkAutoOnly',
        ],
        [
            {
                trigger: { event: 'action' },
                effects: [
                    { ...check, success: [{ kind: 'summon', tier: 1 }] },
                ],
            },
            'abilities.validation.checkSummon',
        ],
    ])('rejects %o', (over, message) => {
        expect(errorsOf(over)).toContain(message);
    });

    it('allows the end of a turn with an automatic roll', () => {
        expect(
            errorsOf({ trigger: { event: 'turnEnd' }, rolls: 'auto' })
        ).toEqual([]);
    });

    it('keeps the new kinds out of the top level of a spell', () => {
        expect(SpellEffectSchema.safeParse(check).success).toBe(false);
        expect(SpellEffectSchema.safeParse({ kind: 'extraTurn' }).success).toBe(
            false
        );
    });

    it('rejects two mechanics with one id in a rules patch', () => {
        const mechanic = {
            id: 'courage',
            name: 'Courage',
            enabled: true,
            appliesTo: 'all',
            ability: ability({}),
        };

        expect(
            RulesetPatchSchema.safeParse({
                customMechanics: { list: [mechanic, mechanic] },
            }).success
        ).toBe(false);
    });
});
