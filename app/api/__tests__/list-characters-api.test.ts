import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { listCharacters } from '@/app/api/campaigns/[id]/characters/list-characters';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: vi.fn() },
        career: { findMany: vi.fn() },
    },
}));
vi.mock('@/lib/server/characters/operations/list-baked-stats', () => ({
    bakedStatsFor: vi.fn(
        async () => new Map([['h1', { maxHp: 15, armorClass: 14 }]])
    ),
}));

const list = async (qs = '') => {
    return listCharacters(
        new Request(`http://x/api${qs}`),
        'camp'
    ) as Promise<NextResponse>;
};

describe('listCharacters status filter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findMany).mockResolvedValue([] as never);
    });

    it('за замовчуванням лише активні', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM: false,
            campaign: { rules: DEFAULT_RULES },
        } as never);

        await list();

        expect(
            vi.mocked(prisma.character.findMany).mock.calls[0][0]?.where
        ).toMatchObject({ status: 'active' });
    });

    it.each(['', '?compact=1', '?type=player'])(
        'a player gets no story of the heroes of others: %s',
        async (qs) => {
            vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
                userId: 'u',
                isDM: false,
                campaign: { rules: DEFAULT_RULES },
            } as never);

            await list(qs);

            const select = vi.mocked(prisma.character.findMany).mock.calls[0][0]
                ?.select;

            expect(select).toBeTruthy();
            for (const column of ['goals', 'notes', 'background'])
                expect(select).not.toHaveProperty(column);
        }
    );

    it('чернетки для гравця — 403', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM: false,
            campaign: { rules: DEFAULT_RULES },
        } as never);

        expect((await list('?status=pending')).status).toBe(403);
        expect(prisma.character.findMany).not.toHaveBeenCalled();
    });

    it('чернетки для DM', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM: true,
            campaign: { rules: DEFAULT_RULES },
        } as never);

        await list('?status=pending');

        const arg = vi.mocked(prisma.character.findMany).mock.calls[0][0];

        expect(arg?.where).toMatchObject({ status: 'pending' });
        expect(arg?.select).toMatchObject({ reviewNote: true });
    });
});

describe('listCharacters baked maxHp', () => {
    const access = (isDM: boolean) =>
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM,
            campaign: { rules: DEFAULT_RULES, maxLevel: 20 },
        } as never);

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findMany).mockResolvedValue([
            { id: 'h1', name: 'A', characteristics: { armorClass: 12 } },
            { id: 'h2', name: 'B' },
        ] as never);
    });

    it('DM with maxHp=1 gets the baked value where it was built', async () => {
        access(true);

        const body = await (await list('?maxHp=1')).json();

        expect(body[0].maxHp).toBe(15);
        expect(body[0].armorClass).toBe(14);
        expect(body[1].maxHp).toBeUndefined();
    });

    it('baked AC wins over the stored armorClass column', async () => {
        access(true);

        const body = await (await list('?maxHp=1')).json();

        expect(body[0].armorClass).toBe(14);
    });

    it('no flag or non-DM: no maxHp', async () => {
        access(true);

        expect((await (await list()).json())[0].maxHp).toBeUndefined();

        access(false);

        expect(
            (await (await list('?maxHp=1')).json())[0].maxHp
        ).toBeUndefined();
    });
});

describe('listCharacters type scope', () => {
    const whereFor = async (isDM: boolean, qs: string) => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM,
            campaign: { rules: DEFAULT_RULES },
        } as never);

        expect((await list(qs)).status).toBe(200);

        return vi.mocked(prisma.character.findMany).mock.calls[0][0]?.where;
    };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findMany).mockResolvedValue([] as never);
    });

    it.each([
        '',
        '?compact=1',
        '?type=npc_hero',
        '?type=npc_hero&compact=1',
        '?type=bogus',
        '?type=player',
    ])('a player only gets player characters: "%s"', async (qs) => {
        expect(await whereFor(false, qs)).toEqual({
            campaignId: 'camp',
            status: 'active',
            type: 'player',
        });
    });

    it.each([
        ['', undefined],
        ['?compact=1', undefined],
        ['?type=npc_hero', 'npc_hero'],
        ['?type=npc_hero&compact=1', 'npc_hero'],
        ['?type=player', 'player'],
    ])('the DM filter is unchanged: "%s" -> %s', async (qs, type) => {
        expect((await whereFor(true, qs))?.type).toBe(type);
    });
});

describe('listCharacters hero roles', () => {
    const rules = defaultRulesFor({ key: 'wfrp' });

    const hero = (id: string, controlledBy: string, tier: number) => ({
        id,
        controlledBy,
        characteristics: { career: { careerId: 'k1', tier, ticks: [] } },
    });

    const open = (isDM: boolean, campaignRules: unknown = rules) =>
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u',
            isDM,
            campaign: { rules: campaignRules, maxLevel: 20 },
        } as never);

    const roles = async (qs = '') =>
        ((await (await list(qs)).json()) as { role?: unknown }[]).map(
            (h) => h.role
        );

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findMany).mockResolvedValue([
            hero('h1', 'u', 2),
            hero('h2', 'other', 1),
            { id: 'h3', controlledBy: 'other', characteristics: {} },
        ] as never);
        vi.mocked(prisma.career.findMany).mockResolvedValue([
            { id: 'k1', name: 'Wizard' },
        ] as never);
    });

    afterEach(() => vi.restoreAllMocks());

    it('the full list names the role and its level, drafts included', async () => {
        open(true);

        const named = [
            { name: 'Wizard', level: 2 },
            { name: 'Wizard', level: 1 },
            undefined,
        ];

        expect(await roles()).toEqual(named);
        expect(await roles('?status=pending')).toEqual(named);
        expect(await roles('?maxHp=1')).toEqual(named);
    });

    it('the compact list reads no roles', async () => {
        open(true);

        expect(await roles('?compact=1')).toEqual([
            undefined,
            undefined,
            undefined,
        ]);
        expect(prisma.career.findMany).not.toHaveBeenCalled();
    });

    it('what the system hides from a player is not named to them', async () => {
        vi.spyOn(
            ruleSystemOf(rules).characteristics,
            'redact'
        ).mockImplementation((value, viewer) => (viewer.isOwner ? value : {}));
        open(false);

        expect(await roles()).toEqual([
            { name: 'Wizard', level: 2 },
            undefined,
            undefined,
        ]);
    });

    it('a system without roles adds nothing', async () => {
        open(true, DEFAULT_RULES);

        expect(await roles()).toEqual([undefined, undefined, undefined]);
        expect(prisma.career.findMany).not.toHaveBeenCalled();
    });
});
