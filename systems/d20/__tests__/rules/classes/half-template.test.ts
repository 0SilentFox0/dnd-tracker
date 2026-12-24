import { describe, expect, it } from 'vitest';

import classes from '@/data/templates/srd-5.2/classes.json';
import { toGameClassData } from '@/systems/d20/rules/classes/row';
import { createClassSchema } from '@/systems/d20/rules/classes/schema';

describe('SRD Bard template', () => {
    it('keeps the half-proficiency flag through the schema and the row mapper', () => {
        const bard = (classes as { name: string }[]).find(
            (c) => c.name === 'Bard'
        )!;

        const parsed = createClassSchema.parse(bard);

        expect(parsed.proficiencies.half).toBe(true);
        expect(
            toGameClassData({ ...parsed, id: 'b' } as never).proficiencies.half
        ).toBe(true);
    });
});
