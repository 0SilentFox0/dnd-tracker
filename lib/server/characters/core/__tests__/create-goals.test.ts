import { describe, expect, it } from 'vitest';

import { GOAL_TEXT_MAX, MAX_GOALS } from '@/lib/constants/characters';
import { createCharacterSchema } from '@/lib/server/characters/core/input/create-character-schema';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { characterToFormData, formDataToCharacter } from '@/lib/utils/characters/character-form';

const hero = { name: 'A', type: 'npc_hero', controlledBy: 'u1' };

const goal = { text: 'Find the brother', kind: 'main' };

const parse = (goals: unknown) =>
    createCharacterSchema.safeParse({ ...hero, goals });

describe('goals of a new hero', () => {
    it('are accepted within the draft limits', () => {
        expect(parse([goal]).data?.goals).toEqual([goal]);
        expect(parse(Array(MAX_GOALS + 1).fill(goal)).success).toBe(false);
        expect(
            parse([{ ...goal, text: 'x'.repeat(GOAL_TEXT_MAX + 1) }]).success
        ).toBe(false);
    });

    it('are not part of an edit', () => {
        expect(updateCharacterSchema.parse({ goals: [goal] })).not.toHaveProperty(
            'goals'
        );

        const form = characterToFormData({ name: 'A', goals: [goal] } as never);

        expect(formDataToCharacter(form)).not.toHaveProperty('goals');
    });

    it('go into the body of a create only when there are some', () => {
        const form = characterToFormData({ name: 'A' });

        form.basicInfo.goals = [{ text: 'S', kind: 'secret' }];

        expect(formDataToCharacter(form).goals).toEqual(form.basicInfo.goals);
    });
});
