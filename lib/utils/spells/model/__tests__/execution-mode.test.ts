import { describe, expect, it } from 'vitest';

import { isUtilitySpell, SPELL_EXECUTION_MODES } from '../execution';
import { readSpellDefinition } from '../read';
import { SpellDefinitionSchema } from '../schema';

const base = {
    dice: 0,
    cost: 'action',
    targeting: { kind: 'self' },
    resolution: { kind: 'auto' },
    effects: [],
    raceModifiers: [],
};

describe('utility execution mode', () => {
    it('schema accepts exactly the listed modes', () => {
        for (const executionMode of SPELL_EXECUTION_MODES)
            expect(
                SpellDefinitionSchema.safeParse({ ...base, executionMode })
                    .success
            ).toBe(true);
        expect(
            SpellDefinitionSchema.safeParse({ ...base, executionMode: 'x' })
                .success
        ).toBe(false);
    });

    it('schema accepts utility and a missing mode', () => {
        expect(
            SpellDefinitionSchema.safeParse({
                ...base,
                executionMode: 'utility',
            }).success
        ).toBe(true);
        expect(SpellDefinitionSchema.safeParse(base).success).toBe(true);
        expect(
            SpellDefinitionSchema.safeParse({ ...base, executionMode: 'x' })
                .success
        ).toBe(false);
    });

    it('read returns utility from the column, native stays implicit', () => {
        expect(
            readSpellDefinition({ executionMode: 'utility' } as never)
                .executionMode
        ).toBe('utility');
        expect(
            readSpellDefinition({ executionMode: 'native' } as never)
                .executionMode
        ).toBeUndefined();
    });

    it('isUtilitySpell is true only for utility', () => {
        expect(isUtilitySpell({ executionMode: 'utility' })).toBe(true);
        expect(isUtilitySpell({ executionMode: 'manual' })).toBe(false);
        expect(isUtilitySpell({})).toBe(false);
    });
});
