import { describe, expect, it } from 'vitest';

import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import {
    defaultSpellForm,
    formToPayload,
} from '@/lib/utils/spells/model/form';
import {
    readSpellDefinition,
    spellDefinitionColumns,
} from '@/lib/utils/spells/model/read';

describe('the price of a spell in actions', () => {
    it('survives save and read', () => {
        const payload = formToPayload({
            ...defaultSpellForm(),
            name: 'Slow word',
            casting: { actionAmount: 2 },
        });

        const stored = spellDefinitionColumns(
            readSpellDefinition({ id: 's', casting: payload.casting })
        );

        const read = readSpellDefinition({ id: 's', casting: stored.casting });

        expect(costOfSpell(read).amount).toBe(2);
    });
});
