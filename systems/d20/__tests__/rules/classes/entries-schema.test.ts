import { describe, expect, it } from 'vitest';

import { CharacterClassesSchema } from '@/systems/d20/rules/classes/entries-schema';

describe('CharacterClassesSchema', () => {
    it('rejects a repeated classId', () => {
        expect(
            CharacterClassesSchema.safeParse([
                { classId: 'a', level: 1 },
                { classId: 'a', level: 2 },
            ]).success
        ).toBe(false);
    });

    it('rejects level 21', () => {
        expect(
            CharacterClassesSchema.safeParse([{ classId: 'a', level: 21 }])
                .success
        ).toBe(false);
    });

    it('accepts a valid list', () => {
        expect(
            CharacterClassesSchema.safeParse([
                { classId: 'a', subclassId: null, level: 20 },
            ]).success
        ).toBe(true);
    });
});
