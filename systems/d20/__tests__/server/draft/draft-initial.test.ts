import { describe, expect, it, vi } from 'vitest';

import {
    refs,
    rogue,
    scores,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const humanRefs = vi.hoisted(() => ({ value: null as unknown }));

vi.mock('@/systems/d20/server/hero/choice-refs', () => ({
    loadChoiceRefs: vi.fn(async () => humanRefs.value),
}));

import { draftEditInitial } from '@/systems/d20/server/draft/draft-initial';

const row = {
    campaignId: 'c1',
    race: 'Human',
    feats: [],
    classes: [],
    raceChoices: { asi: [{ id: 'strength' }, { id: 'strength' }] },
    skills: {},
    ...scores,
};

describe('draftEditInitial', () => {
    it('shows base scores (stored minus the ASI delta) with the stored picks', async () => {
        humanRefs.value = {
            ...refs,
            race: {
                id: 'r',
                name: 'Human',
                choices: [
                    {
                        id: 'asi',
                        label: 'ASI',
                        level: 1,
                        count: 1,
                        kind: 'abilityScore',
                        points: 2,
                        max: 20,
                    },
                ],
            },
        };

        const result = await draftEditInitial(
            { ...row, strength: 17 },
            DEFAULT_RULES
        );

        expect(result.scores.strength).toBe(15);
        expect(result.choices?.raceChoices).toEqual({
            asi: [{ id: 'strength' }, { id: 'strength' }],
        });
    });

    it('without picks nothing is loaded and scores are untouched', async () => {
        const result = await draftEditInitial(
            { ...row, raceChoices: {} },
            DEFAULT_RULES
        );

        expect(result).toEqual({ choices: undefined, scores });
    });

    it('reads the picked class skills back', async () => {
        humanRefs.value = {
            ...refs,
            classesById: {
                [rogue.id]: {
                    ...rogue,
                    skillChoices: { count: 2, from: ['stealth', 'insight'] },
                },
            },
        };

        const result = await draftEditInitial(
            {
                ...row,
                raceChoices: {},
                classes: [{ classId: rogue.id, level: 1 }],
                skills: { stealth: 1, arcana: 1 },
            },
            { ...DEFAULT_RULES, classes: { enabled: true } }
        );

        expect(result.classSkills).toEqual(['stealth']);
        expect(result.scores).toEqual(scores);
    });
});
