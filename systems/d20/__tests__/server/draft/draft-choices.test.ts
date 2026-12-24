import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    refs,
    rogue,
    sorcerer,
} from '@/lib/utils/characters/choices/__tests__/fixtures';

vi.mock('@/systems/d20/server/hero/choice-refs', () => ({
    loadChoiceRefs: vi.fn(async () => refs),
}));

import { draftChoiceFields } from '@/systems/d20/server/draft/draft-choices';

import { loadChoiceRefs } from '@/systems/d20/server/hero/choice-refs';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const data = {
    name: 'Lia',
    race: 'Elf',
    method: 'standard',
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 12,
    wisdom: 10,
    charisma: 8,
} as const;

const rules = { ...DEFAULT_RULES, classes: { enabled: true } };

describe('draftChoiceFields', () => {
    it('without choices a race with required picks is rejected with 422', async () => {
        const result = await draftChoiceFields({
            campaignId: 'c1',
            rules,
            data,
            classes: [],
        });

        expect(!result.ok && result.response.status).toBe(422);
    });

    it('no choices needed: race and class without choice defs pass', async () => {
        vi.mocked(loadChoiceRefs).mockResolvedValueOnce({
            ...refs,
            race: null,
        });

        const result = await draftChoiceFields({
            campaignId: 'c1',
            rules,
            data: { ...data, race: 'Orc' },
            classes: [],
        });

        expect(result).toMatchObject({ ok: true });
    });

    it('class picks go to the starting class; dm feats are dropped', async () => {
        const lite = {
            ...sorcerer,
            columns: [],
            features: [
                {
                    ...sorcerer.features[0],
                    choices: [{ ...sorcerer.features[0]!.choices![0]!, count: 1 }],
                },
            ],
        };

        vi.mocked(loadChoiceRefs).mockResolvedValueOnce({
            ...refs,
            classesById: { [sorcerer.id]: lite },
        });

        const result = await draftChoiceFields({
            campaignId: 'c1',
            rules,
            data: {
                ...data,
                choices: {
                    raceChoices: {
                        'elven-lineage': [{ id: 'drow' }],
                        'keen-senses': [{ id: 'insight' }],
                    },
                    feats: [
                        { id: 'f-alert', source: 'origin' },
                        { id: 'f-archery', source: 'dm' },
                    ],
                    classChoices: { cantrips: [{ id: 'sp-firebolt' }] },
                },
            },
            classes: [{ classId: sorcerer.id, level: 1 }],
        });

        expect(result).toMatchObject({
            ok: true,
            fields: {
                subrace: 'Drow',
                feats: [{ id: 'f-alert', source: 'origin' }],
                classes: [
                    {
                        classId: sorcerer.id,
                        level: 1,
                        choices: { cantrips: [{ id: 'sp-firebolt' }] },
                    },
                ],
            },
        });
    });

    it('422 response on a bad pick', async () => {
        const result = await draftChoiceFields({
            campaignId: 'c1',
            rules,
            data: {
                ...data,
                choices: { raceChoices: { 'keen-senses': [{ id: 'arcana' }] } },
            },
            classes: [],
        });

        expect(!result.ok && result.response.status).toBe(422);
    });

    it('expertise passes for a picked class skill, fails for one left out', async () => {
        vi.mocked(loadChoiceRefs).mockResolvedValue({
            ...refs,
            classesById: {
                [rogue.id]: {
                    ...rogue,
                    skillChoices: {
                        count: 2,
                        from: ['stealth', 'acrobatics', 'deception'],
                    },
                },
            },
        });

        const elfPicks = {
            'elven-lineage': [{ id: 'drow' }],
            'keen-senses': [{ id: 'insight' }],
        };

        const run = (skill: string) =>
            draftChoiceFields({
                campaignId: 'c1',
                rules,
                data: {
                    ...data,
                    classSkills: ['stealth', 'acrobatics'],
                    choices: {
                        raceChoices: elfPicks,
                        classChoices: {
                            'expertise-1': [{ id: skill }, { id: 'acrobatics' }],
                        },
                    },
                },
                classes: [{ classId: rogue.id, level: 1 }],
            });

        expect((await run('stealth')).ok).toBe(true);
        expect((await run('deception')).ok).toBe(false);
    });
});
