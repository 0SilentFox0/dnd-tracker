import { describe, expect, it } from 'vitest';

import enRegistry from '@/messages/en/abilityRegistry.json';
import enGame from '@/messages/en/gameTerms.json';
import ukRegistry from '@/messages/uk/abilityRegistry.json';
import ukGame from '@/messages/uk/gameTerms.json';

describe('abilityRegistry options.wfrpSkills', () => {
    it.each([
        ['uk', ukRegistry, ukGame],
        ['en', enRegistry, enGame],
    ])('mirrors gameTerms.wfrpSkills (%s)', (_l, registry, game) => {
        expect(registry.options.wfrpSkills).toEqual(game.wfrpSkills);
    });
});
