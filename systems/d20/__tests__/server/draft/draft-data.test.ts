import { describe, expect, it } from 'vitest';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { draftFields } from '@/systems/d20/server/draft/draft-data';

const data = {
    name: 'Hero',
    race: 'Elf',
    strength: 8,
    dexterity: 14,
    constitution: 13,
    intelligence: 10,
    wisdom: 12,
    charisma: 15,
};

describe('draftFields', () => {
    it.each([
        ['a new draft', undefined],
        ['an edited draft', { constitution: 13, intelligence: 10, speed: 35 }],
    ])('%s: scores raised by the picks go to both places', (_, stored) => {
        const raised = { constitution: 15, intelligence: 11, charisma: 15 };

        expect(
            draftFields(data as never, DEFAULT_RULES, undefined, {
                characteristics: stored,
                fields: { constitution: 15, intelligence: 11 },
            })
        ).toMatchObject({
            ...raised,
            characteristics: {
                ...raised,
                ...(stored && { speed: stored.speed }),
            },
        });
    });
});
