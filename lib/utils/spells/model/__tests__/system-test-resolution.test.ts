import { describe, expect, it } from 'vitest';

import { SpellResolutionSchema } from '../schema';

import { SPELL_RESOLUTION_KEYS } from '@/components/spells/form/spell-form-defaults';

describe('systemTest resolution schema', () => {
    it('parses with onPass defaulting to none', () => {
        expect(
            SpellResolutionSchema.parse({ kind: 'systemTest', test: 'cool' })
        ).toEqual({ kind: 'systemTest', test: 'cool', onPass: 'none' });
    });

    it('rejects an empty test and keeps auto as before', () => {
        expect(
            SpellResolutionSchema.safeParse({ kind: 'systemTest', test: '' })
                .success
        ).toBe(false);
        expect(SpellResolutionSchema.parse({ kind: 'auto' })).toEqual({
            kind: 'auto',
        });
    });

    it('the d20 editor does not offer it', () => {
        expect(SPELL_RESOLUTION_KEYS).not.toContain('systemTest');
    });
});
