import { describe, expect, it } from 'vitest';

import {
    readSpellDefinition,
    spellDefinitionColumns,
} from '@/lib/utils/spells/model/read';
import { SpellCastingTimeSchema } from '@/lib/utils/spells/model/schema';

describe('casting.reactionOn', () => {
    it('old row without reactionOn stays valid', () => {
        expect(
            SpellCastingTimeSchema.safeParse({ trigger: 'when hit' }).success
        ).toBe(true);
    });

    it('accepts damageTaken and rejects an unknown event', () => {
        expect(
            SpellCastingTimeSchema.safeParse({
                reactionOn: { on: 'damageTaken' },
            }).success
        ).toBe(true);
        expect(
            SpellCastingTimeSchema.safeParse({ reactionOn: { on: 'moved' } })
                .success
        ).toBe(false);
    });

    it('round-trips through read and columns', () => {
        const casting = {
            reactionOn: {
                on: 'hitAgainst',
                whose: 'ally',
                attackKind: 'melee',
            },
        };

        const def = readSpellDefinition({ id: 's', casting });

        expect(def.casting?.reactionOn).toEqual(casting.reactionOn);
        expect(
            readSpellDefinition({ id: 's', ...spellDefinitionColumns(def) })
                .casting?.reactionOn
        ).toEqual(casting.reactionOn);
    });
});
