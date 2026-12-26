import { randomUUID } from 'node:crypto';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const localDb = await vi.hoisted(async () => {
    const { isLocalDevDatabaseEnv, singleConnectionDatabaseUrl } = await import(
        '@/lib/server/test-support/local-db'
    );

    if (!isLocalDevDatabaseEnv()) return false;

    for (const key of ['DATABASE_URL', 'DIRECT_URL'] as const)
        process.env[key] = singleConnectionDatabaseUrl(key);

    return true;
});

import { reorderScenarioPages } from '../reorder';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { sessionDmActor } from '@/lib/utils/api/access/actor';

const userId = randomUUID();

let campaignId: string;

let otherCampaignId: string;

const createPage = async (
    title: string,
    sortOrder: number,
    campaign = campaignId
) =>
    (
        await prisma.scenarioPage.create({
            data: { campaignId: campaign, kind: 'scene', title, sortOrder },
            select: { id: true },
        })
    ).id;

const orders = async () =>
    Object.fromEntries(
        (
            await prisma.scenarioPage.findMany({
                where: { campaignId: { in: [campaignId, otherCampaignId] } },
                select: { title: true, sortOrder: true },
            })
        ).map((p) => [p.title, p.sortOrder])
    );

const reorder = (ids: string[]) =>
    reorderScenarioPages(sessionDmActor(campaignId, userId), ids);

const contentVersion = async () =>
    (
        await prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { contentVersion: true },
        })
    ).contentVersion;

describe.skipIf(!localDb)('reorderScenarioPages', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: userId,
                email: `${userId}@scenario-order.example.test`,
                displayName: 'Order DM',
            },
        });

        const create = async (name: string) =>
            (
                await createCampaignFromBundle({
                    userId,
                    name: `${name} ${userId}`,
                    bundle: null,
                    system: { key: 'dnd5e' },
                })
            ).campaign.id;

        campaignId = await create('Order');
        otherCampaignId = await create('Order other');
    });

    beforeEach(async () => {
        await prisma.scenarioPage.deleteMany({
            where: { campaignId: { in: [campaignId, otherCampaignId] } },
        });
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({
            where: {
                id: { in: [campaignId, otherCampaignId] },
                dmUserId: userId,
            },
        });
        await prisma.user.deleteMany({ where: { id: userId } });
        await prisma.$disconnect();
    });

    it('hands the places of the given pages out in the new order', async () => {
        const a = await createPage('a', 1);

        const b = await createPage('b', 4);

        const c = await createPage('c', 9);

        await createPage('another arc', 5);

        const changed = await reorder([a, c, b]);

        expect(await orders()).toEqual({ a: 1, c: 4, 'another arc': 5, b: 9 });
        expect(changed.map((p) => [p.id, p.sortOrder])).toEqual([
            [c, 4],
            [b, 9],
        ]);
    });

    it('equal places are pulled apart', async () => {
        const a = await createPage('a', 0);

        const b = await createPage('b', 0);

        await reorder([b, a]);

        expect(await orders()).toEqual({ b: 0, a: 1 });
    });

    it('a page of another campaign or a missing one changes nothing', async () => {
        const a = await createPage('a', 0);

        const b = await createPage('b', 1);

        const foreign = await createPage('foreign', 0, otherCampaignId);

        for (const stranger of [foreign, 'missing'])
            await expect(reorder([b, a, stranger])).rejects.toMatchObject({
                message: API_ERRORS.SCENARIO_NOT_FOUND,
                status: 404,
            });

        expect(await orders()).toEqual({ a: 0, b: 1, foreign: 0 });
    });

    it('a failed write leaves the old order of every page', async () => {
        const last = 2_147_483_647;

        const a = await createPage('a', 0);

        const b = await createPage('b', last);

        const c = await createPage('c', last);

        // the third place does not fit the column: the two writes before it must not stay
        await expect(reorder([b, a, c])).rejects.toThrow();

        expect(await orders()).toEqual({ a: 0, b: last, c: last });
    });

    it('bumps the content version once, and only for template pages', async () => {
        const a = await createPage('a', 0);

        const b = await createPage('b', 1);

        const before = await contentVersion();

        await reorder([b, a]);
        expect(await contentVersion()).toBe(before);

        await prisma.compendiumEntry.createMany({
            data: [a, b].map((localId) => ({
                campaignId,
                canonicalKey: `scenarioPages:${localId}`,
                kind: 'scenarioPages',
                localId,
                edition: '',
                sourceJson: '{}',
                originalName: 'page',
                inputHash: '',
                adapterVersion: '',
                baseline: {},
            })),
        });

        await reorder([a, b]);
        expect(await contentVersion()).toBe(before + 1);
    });
});
