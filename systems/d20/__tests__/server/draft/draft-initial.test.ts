import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    refs,
    rogue,
    scores,
} from '@/systems/d20/__tests__/rules/choices/fixtures';

const humanRefs = vi.hoisted(() => ({ value: null as unknown }));

vi.mock('@/systems/d20/server/hero/choice-refs', () => ({
    loadChoiceRefs: vi.fn(async () => humanRefs.value),
}));

import {
    draftEditInitial,
    draftInitial,
} from '@/systems/d20/server/draft/draft-initial';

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

describe('draftInitial', () => {
    const stored = {
        ...row,
        raceChoices: {},
        name: 'Ann',
        class: 'Rogue',
        archetype: 'unknown',
        alignment: null,
        background: 'Bio',
        backgroundId: null,
        backgroundChoices: null,
        backgroundFeatPicks: null,
        avatar: null,
        primaryAbility: 'dexterity',
        goals: [{ id: 'g1', text: 'Find the map', kind: 'personal' }],
    } as unknown as Parameters<typeof draftInitial>[0];

    it('fills the whole player quiz from the stored row', async () => {
        humanRefs.value = { ...refs, classesById: { [rogue.id]: rogue } };

        expect(
            await draftInitial(
                {
                    ...stored,
                    classes: [{ classId: rogue.id, level: 1 }],
                },
                { ...DEFAULT_RULES, classes: { enabled: true } }
            )
        ).toMatchObject({
            name: 'Ann',
            race: 'Human',
            class: 'Rogue',
            classId: rogue.id,
            archetype: 'warrior',
            background: 'Bio',
            primaryAbility: 'dexterity',
            goals: [{ text: 'Find the map', kind: 'personal' }],
            ...scores,
        });
    });

    it('recognises the way the scores were set', async () => {
        const method = async (over: Partial<typeof scores>) =>
            (await draftInitial({ ...stored, ...over }, DEFAULT_RULES)).method;

        expect(
            await method({
                strength: 15,
                dexterity: 14,
                constitution: 13,
                intelligence: 12,
                wisdom: 10,
                charisma: 8,
            })
        ).toBe('standard');
        expect(await method({ strength: 18, dexterity: 18 })).toBe('rolled');
    });
});
