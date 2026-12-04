import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ContentError } from '@/lib/server/content/errors';

const m = vi.hoisted(() => ({
    applyWorldRest: vi.fn(),
    writeRestLog: vi.fn(),
    commitTravel: vi.fn(),
    readPositions: vi.fn(),
    activePlayerHeroes: vi.fn(),
    readTravelLog: vi.fn(),
    publishWorldChanged: vi.fn(),
    ownedMap: vi.fn(),
    findMarker: vi.fn(),
    ownedMarker: vi.fn(),
    findMap: vi.fn(),
    findParent: vi.fn(),
    tickGameClock: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldMarker: { findFirst: m.findMarker, findUnique: m.findParent },
        worldMap: { findUnique: m.findMap },
    },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ userId: 'u1', campaign: { id: 'c1' } })),
    requireCampaignAccess: vi.fn(),
}));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    tickGameClock: m.tickGameClock,
}));
vi.mock('@/lib/server/world/rest', () => ({
    applyWorldRest: m.applyWorldRest,
}));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: m.publishWorldChanged,
}));
vi.mock('@/lib/server/world/map-handlers', () => ({
    ownedMap: m.ownedMap,
    ownedMarker: m.ownedMarker,
}));
vi.mock('@/lib/server/world/travel-store', () => ({
    activePlayerHeroes: m.activePlayerHeroes,
    commitTravel: m.commitTravel,
    readPositions: m.readPositions,
    readTravelLog: m.readTravelLog,
    toDmHeroes: vi.fn(() => []),
    writeRestLog: m.writeRestLog,
}));

import {
    enterHandler,
    exitHandler,
    logHandler,
    restHandler,
    travelHandler,
} from '../travel-handlers';

import { requireCampaignAccess } from '@/lib/utils/api/api-auth';

const req = (body: unknown) =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

const map = { id: 'm1', revealRadius: 0.1, width: 100, height: 100 };

beforeEach(() => {
    vi.clearAllMocks();
    m.ownedMap.mockResolvedValue(map);
    m.activePlayerHeroes.mockResolvedValue([
        { id: 'h1', name: 'A', avatar: null },
    ]);
    m.readPositions.mockResolvedValue(
        new Map([['h1', { characterId: 'h1', mapId: 'm1', x: 0.3, y: 0.4 }]])
    );
    m.applyWorldRest.mockResolvedValue({ applied: true });
    m.findMarker.mockResolvedValue(null);
    m.ownedMarker.mockResolvedValue({
        id: 'k1',
        mapId: 'm1',
        x: 0.2,
        y: 0.2,
        childMap: { id: 'm2' },
    });
    m.findMap.mockResolvedValue({
        id: 'm2',
        revealRadius: 0.1,
        width: 100,
        height: 100,
        entryX: 0.5,
        entryY: 0.5,
    });
    m.findParent.mockResolvedValue({ id: 'k0', mapId: 'm0', x: 0.2, y: 0.2 });
});

describe('restHandler', () => {
    const body = { mapId: 'm1', characterIds: ['h1'], kind: 'long' };

    it('пише журнал і сповіщає, коли відпочинок застосовано', async () => {
        const res = await restHandler(req(body), 'c1');

        expect(await res.json()).toEqual({ ok: true, applied: true });
        expect(m.writeRestLog).toHaveBeenCalledWith({
            campaignId: 'c1',
            userId: 'u1',
            mapId: 'm1',
            kind: 'long',
            characterIds: ['h1'],
            at: { x: 0.3, y: 0.4 },
        });
        expect(m.publishWorldChanged).toHaveBeenCalledWith('c1', 'm1');
    });

    it('нічого не пише, коли відпочинок не застосовано', async () => {
        m.applyWorldRest.mockResolvedValue({ applied: false });

        const res = await restHandler(req(body), 'c1');

        expect(await res.json()).toEqual({ ok: true, applied: false });
        expect(m.writeRestLog).not.toHaveBeenCalled();
        expect(m.publishWorldChanged).not.toHaveBeenCalled();
    });

    it('400, коли герой не на цій мапі', async () => {
        m.readPositions.mockResolvedValue(
            new Map([['h1', { characterId: 'h1', mapId: 'other', x: 0, y: 0 }]])
        );

        const res = await restHandler(req(body), 'c1');

        expect(res.status).toBe(400);
        expect(m.applyWorldRest).not.toHaveBeenCalled();
    });
});

describe('travelHandler rest', () => {
    const travel = (rest: string) =>
        req({
            mapId: 'm1',
            characterIds: ['h1'],
            to: { x: 0.5, y: 0.5 },
            rest,
        });

    it('відпочиває до commitTravel', async () => {
        await travelHandler(travel('long'), 'c1');

        expect(m.applyWorldRest).toHaveBeenCalledWith(
            expect.anything(),
            'long',
            ['h1']
        );
        expect(m.applyWorldRest.mock.invocationCallOrder[0]).toBeLessThan(
            m.commitTravel.mock.invocationCallOrder[0]
        );
    });

    it('просуває годинник на minutes після відпочинку', async () => {
        await travelHandler(
            req({
                mapId: 'm1',
                characterIds: ['h1'],
                to: { x: 0.5, y: 0.5 },
                rest: 'long',
                minutes: 120,
            }),
            'c1'
        );

        expect(m.tickGameClock).toHaveBeenCalledWith('c1', 120);
        expect(m.applyWorldRest.mock.invocationCallOrder[0]).toBeLessThan(
            m.tickGameClock.mock.invocationCallOrder[0]
        );
    });

    it('передає rest none в applyWorldRest', async () => {
        await travelHandler(travel('none'), 'c1');

        expect(m.applyWorldRest).toHaveBeenCalledWith(
            expect.anything(),
            'none',
            ['h1']
        );
        expect(m.commitTravel).toHaveBeenCalled();
    });

    it('409 від відпочинку скасовує перехід', async () => {
        m.applyWorldRest.mockRejectedValue(new ContentError('busy', 409));

        const res = await travelHandler(travel('short'), 'c1');

        expect(res.status).toBe(409);
        expect(m.commitTravel).not.toHaveBeenCalled();
    });
});

describe('enterHandler rest', () => {
    const enter = (rest: string) =>
        req({ markerId: 'k1', characterIds: ['h1'], rest });

    it('відпочиває до commitTravel', async () => {
        await enterHandler(enter('short'), 'c1');

        expect(m.applyWorldRest).toHaveBeenCalledWith(
            expect.anything(),
            'short',
            ['h1']
        );
        expect(m.applyWorldRest.mock.invocationCallOrder[0]).toBeLessThan(
            m.commitTravel.mock.invocationCallOrder[0]
        );
    });

    it('409 від відпочинку скасовує вхід', async () => {
        m.applyWorldRest.mockRejectedValue(new ContentError('busy', 409));

        const res = await enterHandler(enter('short'), 'c1');

        expect(res.status).toBe(409);
        expect(m.commitTravel).not.toHaveBeenCalled();
    });
});

describe('exitHandler rest', () => {
    const exit = (rest: string) =>
        req({ mapId: 'm1', characterIds: ['h1'], rest });

    beforeEach(() => {
        m.ownedMap.mockResolvedValue({ ...map, parentMarkerId: 'k0' });
    });

    it('відпочиває до commitTravel', async () => {
        await exitHandler(exit('long'), 'c1');

        expect(m.applyWorldRest).toHaveBeenCalledWith(
            expect.anything(),
            'long',
            ['h1']
        );
        expect(m.applyWorldRest.mock.invocationCallOrder[0]).toBeLessThan(
            m.commitTravel.mock.invocationCallOrder[0]
        );
    });

    it('не відпочиває, коли батьківської мапи немає', async () => {
        m.findMap.mockResolvedValue(null);

        const res = await exitHandler(exit('long'), 'c1');

        expect(res.status).toBe(404);
        expect(m.applyWorldRest).not.toHaveBeenCalled();
    });

    it('409 від відпочинку скасовує вихід', async () => {
        m.applyWorldRest.mockRejectedValue(new ContentError('busy', 409));

        const res = await exitHandler(exit('short'), 'c1');

        expect(res.status).toBe(409);
        expect(m.commitTravel).not.toHaveBeenCalled();
    });
});

describe('logHandler', () => {
    it('lets a demo visitor read the whole campaign log like a DM', async () => {
        vi.mocked(requireCampaignAccess).mockResolvedValueOnce({
            userId: 'u1',
            campaign: { id: 'c1' },
            isDM: false,
            isDemo: true,
        } as never);
        m.readTravelLog.mockResolvedValueOnce([{ id: 'l1' }]);

        const res = await logHandler('c1');

        expect(requireCampaignAccess).toHaveBeenCalledWith('c1', false, {
            allowDemo: true,
        });
        expect(m.readTravelLog).toHaveBeenCalledWith('c1', expect.any(Number));
        expect(await res.json()).toEqual([{ id: 'l1' }]);
    });

    it('limits a player to entries of their own heroes', async () => {
        vi.mocked(requireCampaignAccess).mockResolvedValueOnce({
            userId: 'u1',
            campaign: { id: 'c1' },
            isDM: false,
            isDemo: false,
        } as never);
        m.readTravelLog.mockResolvedValueOnce([]);

        await logHandler('c1');

        expect(m.readTravelLog).toHaveBeenCalledWith('c1', expect.any(Number), [
            'h1',
        ]);
    });
});
