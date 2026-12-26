import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { patchBattleSchema } from '@/lib/server/battles/record/schemas';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';

vi.mock('@/lib/db', () => ({ prisma: {} }));

// every field can be given up to the other side of a conflict: what is left must still be a request
// tracks have no editor over a base: a rename or a favourite always carries its field
const updates = Object.entries(CONTENT_RESOURCES)
    .filter(([kind]) => kind !== 'tracks')
    .map(([kind, resource]) => [kind, resource.schemas.update] as const);

describe('a save with no changes', () => {
    it.each(updates)('%s takes an empty edit', (_, schema) => {
        expect(schema.safeParse({}).error?.issues ?? []).toEqual([]);
    });

    it('a hero, a prepared battle and the campaign rules take one too', () => {
        expect(updateCharacterSchema.safeParse({ _base: {} }).success).toBe(
            true
        );
        expect(patchBattleSchema.safeParse({}).success).toBe(true);
        expect(RulesetPatchSchema.safeParse({ _base: {} }).success).toBe(true);
    });
});
