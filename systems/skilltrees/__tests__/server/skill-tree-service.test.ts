import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const db = {
    mainSkill: { findMany: vi.fn() },
    skill: { findMany: vi.fn() },
    skillTree: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
    },
    $transaction: vi.fn(),
};

fakeModule('@/lib/db', () => ({ prisma: db }));

import {
    readSkillTree,
    saveSkillTree,
} from '../../server/service/skill-tree-service';

import { currentContentWrite } from '@/lib/server/content/write-context';
import { treeVersion } from '@/systems/skilltrees/rules/tree-version';

const actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'token' as const,
    scopes: ['content:write' as const],
};

describe('skill-tree-service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        db.$transaction.mockImplementation(async (fn) =>
            fn({
                ...db,
                $queryRaw: async () => [{ id: 'c1' }],
                campaign: { update: async () => ({ contentVersion: 1 }) },
            })
        );
        db.mainSkill.findMany.mockResolvedValue([]);
        db.skill.findMany.mockResolvedValue([]);
    });

    it('невалідне дерево → ContentError 400 з issues', async () => {
        const skills = {
            id: 't',
            race: 'Люди',
            mainSkills: [{ id: 'x', levels: [] }],
        };

        await expect(
            saveSkillTree(actor, { race: 'Люди', skills })
        ).rejects.toMatchObject({ status: 400, issues: expect.any(Array) });
        expect(db.skillTree.create).not.toHaveBeenCalled();
    });

    it('раси ще немає → створює дерево і повертає рядок', async () => {
        db.skillTree.findFirst.mockResolvedValue(null);
        db.skillTree.create.mockResolvedValue({ id: 'new' });
        db.skillTree.update.mockImplementation(async ({ where }) => ({
            id: where.id,
            race: 'Люди',
            skills: {},
        }));

        const saved = await saveSkillTree(actor, {
            treeId: 't1',
            race: 'Люди',
            skills: {},
        });

        expect(db.skillTree.findFirst).toHaveBeenCalledTimes(2);
        expect(db.skillTree.create).toHaveBeenCalledWith({
            data: { campaignId: 'c1', race: 'Люди', skills: {} },
        });
        expect(saved.id).toBe('new');
    });

    describe('a save that names what it was made over', () => {
        const stored = { id: 't1', race: 'Люди', mainSkills: [] };

        const skills = { mainSkills: [] };

        beforeEach(() => {
            db.skillTree.findFirst.mockResolvedValue({ id: 't1', race: 'Люди', skills: stored });
            db.skillTree.update.mockResolvedValue({ id: 't1' });
        });

        const save = (expected?: string) => saveSkillTree(actor, { treeId: 't1', race: 'Люди', skills, expected });

        it('is refused with 409 when the stored tree is another one', async () => {
            await expect(save(treeVersion({ ...stored, race: 'other' }))).rejects.toMatchObject({
                status: 409,
                message: 'skillTree.editor.conflict.refused',
            });
            expect(db.skillTree.update).not.toHaveBeenCalled();
        });

        it('is refused when the caller saw no tree and one is stored', async () => {
            await expect(save(treeVersion(null))).rejects.toMatchObject({ status: 409 });
            expect(db.skillTree.update).not.toHaveBeenCalled();
        });

        it('goes through over the tree it was made over, whatever the key order', async () => {
            await save(treeVersion({ mainSkills: [], race: 'Люди', id: 't1' }));
            expect(db.skillTree.update).toHaveBeenCalled();
        });

        it('goes through from a client that names none', async () => {
            await save();
            expect(db.skillTree.update).toHaveBeenCalled();
        });
    });

    it('readSkillTree шукає за { campaignId, race }', async () => {
        db.skillTree.findFirst.mockResolvedValue(null);

        await expect(readSkillTree(actor, 'Люди')).resolves.toBeNull();
        expect(db.skillTree.findFirst).toHaveBeenCalledWith({
            where: { campaignId: 'c1', race: 'Люди' },
        });
    });

    it('токен із content:read не може зберегти (assertCan у сервісі)', async () => {
        const reader = { ...actor, scopes: ['content:read' as const] };

        await expect(
            saveSkillTree(reader, { race: 'Люди', skills: { mainSkills: [] } })
        ).rejects.toMatchObject({ status: 403 });
        expect(db.skillTree.create).not.toHaveBeenCalled();
    });

    it('не-DM не зберігає дерева', async () => {
        await expect(
            saveSkillTree(
                { ...actor, isDM: false, via: 'session', scopes: null },
                { race: 'Люди', skills: { mainSkills: [] } }
            )
        ).rejects.toMatchObject({ status: 403 });
    });
});

it('saving an existing tree reads and writes inside the shared campaign lock', async () => {
    db.mainSkill.findMany.mockResolvedValue([]);
    db.skill.findMany.mockResolvedValue([]);
    db.skillTree.findFirst.mockResolvedValue({
        id: 'tree',
        campaignId: 'c1',
        race: 'Люди',
        skills: {},
    });
    db.skillTree.update.mockImplementation(async () => ({
        id: 'tree',
        race: currentContentWrite()?.campaignId ?? 'unlocked',
        skills: {},
    }));
    db.$transaction.mockImplementation(async (fn) =>
        fn({
            ...db,
            $queryRaw: async () => [{ id: 'c1' }],
            campaign: { update: async () => ({ contentVersion: 1 }) },
        })
    );
    expect(
        await saveSkillTree(actor, { race: 'Люди', skills: {} })
    ).toMatchObject({ race: 'c1' });
});
