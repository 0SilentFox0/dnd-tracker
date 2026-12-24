import { describe, expect, it } from 'vitest';

import { createClassSchema } from '@/systems/d20/rules/classes/schema';

describe('createClassSchema', () => {
    it('fills defaults', () => {
        const c = createClassSchema.parse({ name: 'Воїн' });

        expect(c).toMatchObject({
            hitDie: 8,
            savingThrows: [],
            proficiencies: { armor: [], weapons: [], tools: [] },
            skillChoices: { count: 0, from: [] },
            caster: 'none',
            spellcastingAbility: null,
            features: [],
            subclassLevel: null,
            subclasses: [],
        });
    });

    it('rejects duplicate subclass ids', () => {
        const sub = { id: 'a', name: 'A', features: [] };

        expect(
            createClassSchema.safeParse({ name: 'X', subclasses: [sub, sub] })
                .success
        ).toBe(false);
    });
});
