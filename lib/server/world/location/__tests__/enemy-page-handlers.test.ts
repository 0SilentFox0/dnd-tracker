import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    dm: vi.fn(),
    findEnemy: vi.fn(),
    findPage: vi.fn(),
    createPage: vi.fn(),
    updateManyPage: vi.fn(),
    ownedPath: vi.fn(),
    countBattles: vi.fn(),
    countTracks: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldEnemyPin: { findUnique: m.findEnemy },
        battleScene: { count: m.countBattles },
        campaignTrack: { count: m.countTracks },
        worldLocationPage: {
            findUnique: m.findPage,
            create: m.createPage,
            updateMany: m.updateManyPage,
            count: vi.fn(async () => 1),
        },
    },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: vi.fn(),
    requireDM: m.dm,
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedLocationPath: m.ownedPath,
    removeLocationFiles: vi.fn(),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    getEnemyPageHandler,
    putEnemyPageHandler,
} from '@/lib/server/world/location/enemy-page-handlers';

const doc = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const pageRow = (version = 2) => ({
    markerId: null,
    enemyPinId: 'e1',
    bannerUrl: null,
    gallery: [],
    kind: null,
    lore: doc('lore'),
    facts: { tags: [], fields: [], text: doc('') },
    inside: doc('inside'),
    battleIds: [],
    trackIds: [],
    version,
});

const enemy = (campaignId = 'c1') => ({
    id: 'e1',
    mapId: 'm1',
    map: { campaignId },
});

const putReq = (body: unknown) =>
    new Request('http://x', {
        method: 'PUT',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

beforeEach(() => {
    vi.resetAllMocks();
    m.dm.mockResolvedValue({ isDM: true, userId: 'u1' });
    m.findEnemy.mockResolvedValue(enemy());
    m.ownedPath.mockReturnValue(true);
});

describe('GET enemy page', () => {
    it('gives the DM the page keyed by the enemy pin', async () => {
        m.findPage.mockResolvedValue(pageRow());

        const res = await getEnemyPageHandler('c1', 'e1');

        const body = await res.json();

        expect(res.status).toBe(200);
        expect(body.canEdit).toBe(true);
        expect(body.page.markerId).toBe('e1');
        expect(m.findPage).toHaveBeenCalledWith({
            where: { enemyPinId: 'e1' },
        });
    });

    it('returns an empty version-0 page when none was saved', async () => {
        m.findPage.mockResolvedValue(null);

        const body = await (await getEnemyPageHandler('c1', 'e1')).json();

        expect(body.page.version).toBe(0);
    });

    it('denies a player before touching any data', async () => {
        m.dm.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        const res = await getEnemyPageHandler('c1', 'e1');

        expect(res.status).toBe(403);
        expect(m.findEnemy).not.toHaveBeenCalled();
        expect(m.findPage).not.toHaveBeenCalled();
    });

    it('rejects an enemy pin of another campaign', async () => {
        m.findEnemy.mockResolvedValue(enemy('other'));

        const res = await getEnemyPageHandler('c1', 'e1');

        expect(res.status).toBe(404);
        expect(m.findPage).not.toHaveBeenCalled();
    });

    it('404s an unknown enemy pin', async () => {
        m.findEnemy.mockResolvedValue(null);

        expect((await getEnemyPageHandler('c1', 'nope')).status).toBe(404);
    });

    it('never exposes marker-only collected data', async () => {
        m.findPage.mockResolvedValue(pageRow());

        const body = await (await getEnemyPageHandler('c1', 'e1')).json();

        expect(body.collected).toEqual({
            childMap: null,
            markers: [],
            quests: [],
        });
    });
});

describe('PUT enemy page', () => {
    it('creates the first version for the enemy pin', async () => {
        m.createPage.mockResolvedValue(pageRow(1));

        const res = await putEnemyPageHandler(
            putReq({ expectedVersion: 0, lore: doc('x') }),
            'c1',
            'e1'
        );

        expect(res.status).toBe(200);
        expect(m.createPage).toHaveBeenCalledWith({
            data: expect.objectContaining({ enemyPinId: 'e1' }),
        });
        expect(m.createPage.mock.calls[0][0].data).not.toHaveProperty(
            'markerId'
        );
    });

    it('409s on a stale version and reports the current one', async () => {
        m.updateManyPage.mockResolvedValue({ count: 0 });
        m.findPage.mockResolvedValue({ ...pageRow(5), bannerUrl: null });

        const res = await putEnemyPageHandler(
            putReq({ expectedVersion: 2, kind: 'city' }),
            'c1',
            'e1'
        );

        expect(res.status).toBe(409);
        expect(m.updateManyPage).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { enemyPinId: 'e1', version: 2 },
            })
        );
    });

    it('rejects a foreign image', async () => {
        m.ownedPath.mockReturnValue(false);

        const res = await putEnemyPageHandler(
            putReq({ expectedVersion: 0, bannerUrl: 'https://evil/x.png' }),
            'c1',
            'e1'
        );

        expect(res.status).toBe(400);
        expect(m.createPage).not.toHaveBeenCalled();
    });

    it('denies a player and a foreign enemy pin', async () => {
        m.dm.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        expect(
            (
                await putEnemyPageHandler(
                    putReq({ expectedVersion: 0 }),
                    'c1',
                    'e1'
                )
            ).status
        ).toBe(403);

        m.dm.mockResolvedValue({ isDM: true, userId: 'u1' });
        m.findEnemy.mockResolvedValue(enemy('other'));

        const res = await putEnemyPageHandler(
            putReq({ expectedVersion: 0 }),
            'c1',
            'e1'
        );

        expect(res.status).toBe(404);
        expect(m.createPage).not.toHaveBeenCalled();
    });
});
