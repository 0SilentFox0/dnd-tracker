import { describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';

vi.mock('@/lib/server/spells/book-spells-by-ids', () => ({
    loadBookSpellsByIds: vi.fn(async () => []),
}));
vi.mock('@/lib/server/scenario/player-story', () => ({
    loadStoryChapters: vi.fn(async () => []),
}));
vi.mock(
    '@/lib/utils/battle/participant/sources/extract-artifacts',
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        loadEquippedArtifactRows: vi.fn(async () => []),
    })
);
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: vi.fn(),
}));

import { buildSheetFor } from '@/lib/server/characters/core/read/sheet-handler';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { elf } from '@/systems/d20/__tests__/rules/choices/fixtures';

const character = {
    id: 'h',
    campaignId: 'c1',
    name: 'Лія',
    avatar: null,
    level: 1,
    class: '',
    subclass: null,
    race: 'Elf',
    subrace: null,
    alignment: null,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 10,
    savingThrows: {},
    skills: {},
    languages: [],
    proficiencies: {},
    spellcastingAbility: null,
    archetype: null,
    primaryAbility: null,
    background: null,
    goals: [],
    classes: [],
    raceChoices: {},
    feats: [],
    personalSkillId: null,
    inventory: null,
    tokens: [],
    resources: {},
    skillTreeProgress: {},
};

const raceRow = (choices: unknown) => ({
    id: elf.id,
    name: 'Elf',
    choices,
    icon: null,
    passiveAbility: null,
    abilities: [],
});

const loadedWith = (choices: unknown, campaign: Record<string, unknown> = {}) => {
    const race = raceRow(choices);

    return {
        context: { campaign: { maxLevel: 20, ...campaign } },
        race,
        freePoints: 0,
        participant: createMockParticipant(),
        build: ruleSystemOf(DEFAULT_RULES).heroBuild?.resolve({
            character: character as never,
            race: race as never,
            refs: { classesById: {}, featsById: {}, backgroundsById: {} },
            rules: DEFAULT_RULES,
        }),
    } as never;
};

describe('buildSheetFor + choices', () => {
    it('a race without choices: no choices block', async () => {
        vi.mocked(buildCharacterParticipant).mockResolvedValue(
            loadedWith([])
        );

        const sheet = await buildSheetFor(
            character as never,
            { isDM: true, isOwner: false },
            { maxLevel: 20, rules: DEFAULT_RULES }
        );

        expect(sheet).not.toHaveProperty('choices');
    });

    it('race with choices: pending lineage + Keen Senses', async () => {
        vi.mocked(buildCharacterParticipant).mockResolvedValue(
            loadedWith(elf.choices)
        );

        const sheet = await buildSheetFor(
            character as never,
            { isDM: true, isOwner: false },
            { maxLevel: 20, rules: DEFAULT_RULES }
        );

        expect(sheet.choices?.pending).toBe(2);
    });

    it('exposes only live sheet effects', async () => {
        vi.mocked(buildCharacterParticipant).mockResolvedValue(
            loadedWith([], { gameMinutes: 100 })
        );

        const entry = (id: string, expiresAt: number) => ({
            id,
            spellId: id,
            name: id,
            casterId: 'c',
            casterName: 'C',
            expiresAt,
        });

        const sheet = await buildSheetFor(
            {
                ...character,
                sheetEffects: [entry('old', 100), entry('live', 130)],
            } as never,
            { isDM: true, isOwner: false },
            { maxLevel: 20, rules: DEFAULT_RULES }
        );

        expect(sheet.sheetEffects?.map((e) => e.id)).toEqual(['live']);
    });
});
