import { describe, expect, it } from 'vitest';

import { classDraftSchema, draftSchema } from '../draft-schema';

import { GOAL_TEXT_MAX, MAX_GOALS } from '@/lib/constants/characters';
import { characterFields } from '@/lib/server/characters/core/input/input-fields';
import { wfrpDraftIdentitySchema } from '@/systems/wfrpcreation/server/draft/wfrp-draft-schema';

const goals = Array.from({ length: MAX_GOALS }, () => ({
    text: 'g'.repeat(GOAL_TEXT_MAX),
    kind: 'personal',
}));

describe('a draft re-saved after its goals grew on the sheet', () => {
    it.each([
        ['flat', draftSchema.shape.goals],
        ['class', classDraftSchema.shape.goals],
        ['wfrp', wfrpDraftIdentitySchema.shape.goals],
    ])('%s draft takes as many goals as a sheet holds', (_, schema) => {
        expect(schema.safeParse(goals).success).toBe(true);
    });
});

describe('a draft re-saved after its story grew on the sheet', () => {
    const story = 'b'.repeat(characterFields.background.maxLength ?? 0);

    it.each([
        ['flat', draftSchema.shape.background],
        ['class', classDraftSchema.shape.background],
        ['wfrp', wfrpDraftIdentitySchema.shape.background],
    ])('%s draft takes as long a story as a sheet holds', (_, schema) => {
        expect(schema.safeParse(story).success).toBe(true);
    });
});
