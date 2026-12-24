import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    campaign: { findUniqueOrThrow: vi.fn() },
    skill: { findMany: vi.fn() },
    mainSkill: { findMany: vi.fn(), findFirst: vi.fn() },
    skillTree: { findMany: vi.fn() },
    spell: { findMany: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));

import {
    mainSkillsDmPage,
    skillsDmPage,
} from '@/systems/skilltrees/server/dm-pages';

const AT = new Date('2026-01-02T03:04:05.000Z');

const ISO = AT.toISOString();

const mainSkill = {
    id: 'm1',
    campaignId: 'c1',
    name: 'Attack',
    color: 'red',
    createdAt: AT,
    updatedAt: AT,
};

const skill = {
    id: 's1',
    campaignId: 'c1',
    name: 'Strike',
    description: null,
    icon: null,
    image: null,
    spellId: null,
    spellGroupId: null,
    mainSkillId: 'm1',
    abilities: [],
    createdAt: AT,
};

const page = (rest: string[]) => skillsDmPage({ campaignId: 'c1', rest });

const mainPage = (rest: string[]) =>
    mainSkillsDmPage({ campaignId: 'c1', rest });

describe('skilltrees DM page resolvers', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        db.skill.findMany.mockResolvedValue([skill]);
        db.mainSkill.findMany.mockResolvedValue([mainSkill]);
        db.spell.findMany.mockResolvedValue([{ id: 'sp', name: 'Fireball' }]);
    });

    it('the skill list carries the rows as the API gives them, stamped by the server', async () => {
        const before = Date.now();

        const result = await page([]);

        expect(result).toMatchObject({
            view: { type: 'list' },
            data: { skills: [{ id: 's1', name: 'Strike', createdAt: ISO }] },
        });
        expect(
            (result?.data as { seededAt: number }).seededAt
        ).toBeGreaterThanOrEqual(before);
    });

    it('a new skill needs the spells, an existing one the branches too', async () => {
        const spells = [{ id: 'sp', name: 'Fireball' }];

        expect(await page(['new'])).toEqual({
            view: { type: 'new' },
            data: { spells },
        });
        expect(await page(['s1'])).toEqual({
            view: { type: 'edit', id: 's1' },
            data: {
                spells,
                mainSkills: [{ ...mainSkill, createdAt: ISO, updatedAt: ISO }],
            },
        });
        expect(db.mainSkill.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
            orderBy: { name: 'asc' },
        });
    });

    it('the print view loads the campaign name, skills, branches and trees', async () => {
        db.campaign.findUniqueOrThrow.mockResolvedValue({ name: 'Ashan' });
        db.mainSkill.findMany.mockResolvedValue([
            {
                id: 'm1',
                name: 'Fire',
                color: 'red',
                spellGroup: { name: 'Destruction' },
            },
        ]);
        db.skillTree.findMany.mockResolvedValue([{ id: 't1', skills: {} }]);

        expect(await page(['print'])).toMatchObject({
            view: { type: 'print' },
            data: {
                campaignName: 'Ashan',
                skills: [{ id: 's1', abilitySummary: [] }],
                mainSkills: [
                    {
                        id: 'm1',
                        name: 'Fire',
                        color: 'red',
                        spellGroupName: 'Destruction',
                    },
                ],
                skillTrees: [{ id: 't1', skills: {} }],
            },
        });

        for (const table of [db.skill, db.mainSkill, db.skillTree])
            expect(table.findMany.mock.calls[0][0].where).toEqual({
                campaignId: 'c1',
            });
    });

    it('main skills: the list in creation order, one branch of this campaign, else nothing', async () => {
        const row = { ...mainSkill, createdAt: ISO, updatedAt: ISO };

        expect(await mainPage([])).toEqual({
            view: { type: 'list' },
            data: [row],
        });
        expect(db.mainSkill.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
            orderBy: { createdAt: 'asc' },
        });

        db.mainSkill.findFirst.mockResolvedValue(mainSkill);
        expect(await mainPage(['m1'])).toEqual({
            view: { type: 'edit', id: 'm1' },
            data: row,
        });
        expect(db.mainSkill.findFirst).toHaveBeenCalledWith({
            where: { id: 'm1', campaignId: 'c1' },
        });

        db.mainSkill.findFirst.mockResolvedValue(null);
        expect(await mainPage(['foreign'])).toBeNull();
    });

    it('deeper addresses do not exist', async () => {
        expect(await page(['s1', 'edit'])).toBeNull();
        expect(await mainPage(['m1', 'edit'])).toBeNull();
    });
});
