import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';
import { buildTreeJson } from '@/systems/skilltrees/rules/tree';
import { resolveCharacterSkillEntries } from '@/systems/skilltrees/server/participant/skill-entries';

const db = {
    skillTree: { findFirst: vi.fn() },
    skill: { findMany: vi.fn() },
    mainSkill: { findMany: vi.fn() },
    skillTreeProgress: { findMany: vi.fn() },
    character: { findMany: vi.fn() },
};

fakeModule('@/lib/db', () => ({ prisma: db }));

const TREE = {
    id: 'row-tree',
    race: 'Elf',
    skills: buildTreeJson({
        race: 'Elf',
        branches: [
            {
                id: 'attack',
                name: 'Attack',
                color: 'red',
                levels: { basic: 'lvl-b' },
                outer: [],
            },
        ],
        racial: {},
    }),
};

const character = (extra: Record<string, unknown> = {}) =>
    ({
        id: 'c',
        race: 'Elf',
        campaignId: 'camp',
        ...extra,
    }) as never;

describe('resolveCharacterSkillEntries without preloaded data', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        db.skillTreeProgress.findMany.mockResolvedValue([
            {
                characterId: 'c',
                progress: {
                    'row-tree': { unlockedSkills: ['attack_basic_level'] },
                },
            },
        ]);
    });

    it('loads tree, skills and main skill spell groups from the database', async () => {
        db.skillTree.findFirst.mockResolvedValue(TREE);
        db.skill.findMany.mockResolvedValue([
            { id: 'lvl-b', name: 'Strike', mainSkillId: 'attack' },
        ]);
        db.mainSkill.findMany.mockResolvedValue([
            { id: 'attack', spellGroupId: 'fire' },
        ]);

        const entries = await resolveCharacterSkillEntries(character(), 'camp');

        expect(entries).toHaveLength(1);
        expect(entries[0]).toMatchObject({
            mainSkillId: 'attack',
            mainSkillSpellGroupId: 'fire',
        });
        expect(entries[0].row.id).toBe('lvl-b');
    });

    it('leaves the spell group empty when the main skill has none', async () => {
        db.skillTree.findFirst.mockResolvedValue(TREE);
        db.skill.findMany.mockResolvedValue([
            { id: 'lvl-b', name: 'Strike', mainSkillId: 'attack' },
        ]);
        db.mainSkill.findMany.mockResolvedValue([
            { id: 'attack', spellGroupId: null },
        ]);

        const [entry] = await resolveCharacterSkillEntries(character(), 'camp');

        expect(entry.mainSkillSpellGroupId).toBeNull();
    });

    it('returns only the personal skill when the race has no tree', async () => {
        db.skillTree.findFirst.mockResolvedValue(null);
        db.skill.findMany.mockResolvedValue([
            { id: 'pers', name: 'Personal', mainSkillId: null },
        ]);
        db.mainSkill.findMany.mockResolvedValue([]);

        const entries = await resolveCharacterSkillEntries(
            character({ personalSkillId: ' pers ' }),
            'camp'
        );

        expect(entries).toHaveLength(1);
        expect(entries[0]).toMatchObject({ personal: true, level: 'basic' });
        expect(db.mainSkill.findMany).not.toHaveBeenCalled();
    });

    it('skips rows that no longer exist', async () => {
        db.skillTree.findFirst.mockResolvedValue(TREE);
        db.skill.findMany.mockResolvedValue([]);

        expect(await resolveCharacterSkillEntries(character(), 'camp')).toEqual(
            []
        );
    });
});
