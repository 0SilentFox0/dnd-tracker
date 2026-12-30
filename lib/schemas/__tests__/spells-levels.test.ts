import { describe, expect, it } from 'vitest';

import { createSpellSchema } from '@/lib/schemas/content/spells';

const minimal = {
    name: 'Тест',
    description: null,
    appearanceDescription: null,
    stackable: false,
    maxStacks: null,
    concentration: false,
};

describe('createSpellSchema level', () => {
    it('accepts cantrip and 9th circle', () => {
        expect(
            createSpellSchema.safeParse({ ...minimal, level: 0 }).success
        ).toBe(true);
        expect(
            createSpellSchema.safeParse({ ...minimal, level: 9 }).success
        ).toBe(true);
        expect(
            createSpellSchema.safeParse({ ...minimal, level: 11 }).success
        ).toBe(false);
    });
});
