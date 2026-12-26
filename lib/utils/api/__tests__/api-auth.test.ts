import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    requireAuth,
    requireAuthUser,
    requireCampaignAccess,
    requireDM,
} from '../api-auth';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    CampaignRole,
    type CampaignRoleValue,
} from '@/lib/constants/campaign/campaigns';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';

const getUser = vi.hoisted(() => vi.fn());

const getClaims = vi.hoisted(() => vi.fn());

const findCampaign = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser, getClaims } }),
}));
vi.mock('@/lib/db', () => ({
    prisma: { campaign: { findUnique: findCampaign } },
}));

const campaign = (role?: CampaignRoleValue) => ({
    id: 'c1',
    kind: 'campaign',
    maxLevel: 20,
    rules: { system: { key: 'homm' } },
    members: role ? [{ userId: 'u1', role }] : [],
});

const statusOf = (result: unknown) =>
    result instanceof NextResponse ? result.status : 200;

describe('api-auth', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getUser.mockResolvedValue({
            data: {
                user: {
                    id: 'u1',
                    email: 'a@b.c',
                    user_metadata: { name: 'A' },
                },
            },
        });
        getClaims.mockResolvedValue({
            data: { claims: { sub: 'u1', email: 'a@b.c' } },
        });
    });

    describe('requireAuth', () => {
        it('без сесії — 401', async () => {
            getClaims.mockResolvedValue({ data: null, error: null });

            expect(statusOf(await requireAuth())).toBe(401);
        });

        it('невалідний токен — 401', async () => {
            getClaims.mockResolvedValue({
                data: null,
                error: new Error('invalid JWT'),
            });

            expect(statusOf(await requireAuth())).toBe(401);
        });

        it('із сесією — userId з claims без запиту до Supabase Auth', async () => {
            expect(await requireAuth()).toEqual({ userId: 'u1' });
            expect(getUser).not.toHaveBeenCalled();
        });
    });

    describe('requireAuthUser', () => {
        it('без сесії — 401', async () => {
            getUser.mockResolvedValue({ data: { user: null } });

            expect(statusOf(await requireAuthUser())).toBe(401);
        });

        it('повертає email і user_metadata з Supabase Auth', async () => {
            expect(await requireAuthUser()).toEqual({
                userId: 'u1',
                authUser: {
                    id: 'u1',
                    email: 'a@b.c',
                    user_metadata: { name: 'A' },
                },
            });
        });
    });

    describe('requireCampaignAccess', () => {
        it('без сесії — 401 без запиту до БД', async () => {
            getClaims.mockResolvedValue({ data: null, error: null });

            expect(statusOf(await requireCampaignAccess('c1'))).toBe(401);
            expect(findCampaign).not.toHaveBeenCalled();
        });

        it('шукає членство лише поточного користувача', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.PLAYER));

            await requireCampaignAccess('c1');

            expect(findCampaign).toHaveBeenCalledWith({
                where: { id: 'c1' },
                select: {
                    id: true,
                    kind: true,
                    maxLevel: true,
                    rules: true,
                    updatedAt: true,
                    allowPlayerEdit: true,
                    demoOwnerId: true,
                    members: {
                        where: { userId: 'u1' },
                        select: { userId: true, role: true },
                    },
                },
            });
        });

        it('неіснуюча кампанія — 404', async () => {
            findCampaign.mockResolvedValue(null);

            expect(statusOf(await requireCampaignAccess('c1'))).toBe(404);
        });

        it('не член — 403', async () => {
            findCampaign.mockResolvedValue(campaign());

            expect(statusOf(await requireCampaignAccess('c1'))).toBe(403);
        });

        it('a demo copy is a normal DM campaign for its owner', async () => {
            findCampaign.mockResolvedValue({
                ...campaign(CampaignRole.DM),
                demoOwnerId: 'u1',
            });

            expect(await requireDM('c1')).toMatchObject({
                userId: 'u1',
                isDM: true,
            });
        });

        it('isDM: true для DM, false для гравця', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.DM));
            expect(await requireCampaignAccess('c1')).toMatchObject({
                isDM: true,
            });

            findCampaign.mockResolvedValue(campaign(CampaignRole.PLAYER));
            expect(await requireCampaignAccess('c1')).toMatchObject({
                isDM: false,
            });
        });

        it('відмови мають форму { error } українською', async () => {
            findCampaign.mockResolvedValue(null);
            expect(
                await (
                    (await requireCampaignAccess('c1')) as NextResponse
                ).json()
            ).toMatchObject({ error: API_ERRORS.CAMPAIGN_NOT_FOUND });

            findCampaign.mockResolvedValue(campaign());
            expect(
                await (
                    (await requireCampaignAccess('c1')) as NextResponse
                ).json()
            ).toMatchObject({ error: API_ERRORS.FORBIDDEN });
        });

        it('гравець — доступ і дані кампанії', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.PLAYER));

            const access = await requireCampaignAccess('c1');

            expect(access).toMatchObject({
                userId: 'u1',
                role: CampaignRole.PLAYER,
                campaign: { id: 'c1', maxLevel: 20 },
            });
            expect(access).not.toHaveProperty('campaign.members');
        });
    });

    describe('requireDM', () => {
        it('гравець — 403', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.PLAYER));

            expect(statusOf(await requireDM('c1'))).toBe(403);
        });

        it('DM — доступ', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.DM));

            expect(statusOf(await requireDM('c1'))).toBe(200);
        });

        it('не член — 403', async () => {
            findCampaign.mockResolvedValue(campaign());

            expect(statusOf(await requireDM('c1'))).toBe(403);
        });
    });

    describe('requireNonDemoDM', () => {
        it('DM of an ordinary campaign passes', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.DM));

            expect(statusOf(await requireNonDemoDM('c1'))).toBe(200);
        });

        it('DM of a demo copy gets 403 DEMO_FEATURE_DISABLED', async () => {
            findCampaign.mockResolvedValue({
                ...campaign(CampaignRole.DM),
                demoOwnerId: 'u1',
            });

            const result = await requireNonDemoDM('c1');

            expect(statusOf(result)).toBe(403);
            expect(await (result as NextResponse).json()).toMatchObject({
                error: API_ERRORS.DEMO_FEATURE_DISABLED,
            });
        });

        it('keeps the base failures (not a DM, 403)', async () => {
            findCampaign.mockResolvedValue(campaign(CampaignRole.PLAYER));

            expect(statusOf(await requireNonDemoDM('c1'))).toBe(403);
        });
    });
});
