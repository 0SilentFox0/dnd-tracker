import { describe, expect, it } from 'vitest';

import { stashActionSchema } from '@/lib/server/characters/core/stash-schema';

describe('stashActionSchema', () => {
    it('a granted consumable with a long artifact text can be edited', () => {
        const parsed = stashActionSchema.safeParse({
            action: 'editItem',
            itemId: 'i1',
            name: 'n'.repeat(110),
            description: 'd'.repeat(4000),
            quantity: 2,
            consumable: true,
        });

        expect(parsed.success).toBe(true);
    });
});
