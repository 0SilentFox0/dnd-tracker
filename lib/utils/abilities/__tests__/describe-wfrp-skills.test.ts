import { describe, expect, it } from 'vitest';

import enGame from '@/messages/en/gameTerms.json';
import enWfrp from '@/messages/en/wfrpRegistry.json';
import ukGame from '@/messages/uk/gameTerms.json';
import ukWfrp from '@/messages/uk/wfrpRegistry.json';

describe('wfrpRegistry options.wfrpSkills', () => {
    it.each([
        ['uk', ukWfrp, ukGame],
        ['en', enWfrp, enGame],
    ])('mirrors gameTerms.wfrpSkills (%s)', (_l, registry, game) => {
        expect(registry.options.wfrpSkills).toEqual(game.wfrpSkills);
    });
});
