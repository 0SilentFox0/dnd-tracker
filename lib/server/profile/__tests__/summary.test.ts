import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getProfileSummary } from '../summary';

import { fakeModule } from '@/lib/test/fake-modules';

const db = {
    memberCount: vi.fn(),
    characterCount: vi.fn(),
    memberFind: vi.fn(),
    characterFind: vi.fn(),
};

fakeModule('@/lib/db', () => ({
    prisma: {
        campaignMember: { count: db.memberCount, findMany: db.memberFind },
        character: { count: db.characterCount, findMany: db.characterFind },
    },
}));

const live = { status: 'active', kind: 'campaign', demoOwnerId: null };

beforeEach(() => {
    vi.clearAllMocks();
    db.memberCount.mockResolvedValue(3);
    db.characterCount.mockResolvedValue(2);
    db.memberFind.mockResolvedValue([]);
    db.characterFind.mockResolvedValue([]);
});

describe('getProfileSummary', () => {
    it('passes the live-campaign filters to Prisma', async () => {
        await getProfileSummary('u1');

        expect(db.memberCount).toHaveBeenCalledWith({
            where: { userId: 'u1', campaign: live },
        });
        expect(db.characterCount).toHaveBeenCalledWith({
            where: {
                controlledBy: 'u1',
                type: 'player',
                status: 'active',
                campaign: live,
            },
        });
    });

    it('returns counts and empty recent lists', async () => {
        await expect(getProfileSummary('u1')).resolves.toEqual({
            campaigns: 3,
            characters: 2,
            recentCampaigns: [],
            recentCharacters: [],
        });
    });

    it('limits and orders the recent lists with the same filters', async () => {
        await getProfileSummary('u1');

        expect(db.memberFind).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { userId: 'u1', campaign: live },
                orderBy: { campaign: { updatedAt: 'desc' } },
                take: 5,
            })
        );
        expect(db.characterFind).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    controlledBy: 'u1',
                    type: 'player',
                    status: 'active',
                    campaign: live,
                },
                orderBy: { updatedAt: 'desc' },
                take: 6,
            })
        );
    });

    it('maps recent campaigns and heroes to plain props', async () => {
        db.memberFind.mockResolvedValue([
            {
                role: 'dm',
                campaign: {
                    id: 'c1',
                    name: 'Camp',
                    updatedAt: new Date('2026-11-20T10:00:00.000Z'),
                },
            },
        ]);
        db.characterFind.mockResolvedValue([
            {
                id: 'h1',
                name: 'Hero',
                level: 4,
                class: 'Wizard',
                avatar: null,
                campaignId: 'c1',
                campaign: { name: 'Camp', rules: { system: { key: 'dnd5e' } } },
            },
            {
                id: 'h2',
                name: 'Otto',
                level: 1,
                class: '',
                avatar: null,
                campaignId: 'c2',
                campaign: { name: 'Grim', rules: { system: { key: 'wfrp' } } },
            },
        ]);

        const result = await getProfileSummary('u1');

        expect(result.recentCampaigns).toEqual([
            {
                id: 'c1',
                name: 'Camp',
                role: 'dm',
                updatedAt: '2026-11-20T10:00:00.000Z',
            },
        ]);
        expect(result.recentCharacters[0]).toMatchObject({
            id: 'h1',
            level: 4,
            className: 'Wizard',
            campaignName: 'Camp',
        });
        expect(result.recentCharacters[1].level).toBeNull();
    });
});
