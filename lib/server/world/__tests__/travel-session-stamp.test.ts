import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => {
    const logCreate = vi.fn();

    const findReveals = vi.fn();

    return {
        activeSession: vi.fn(),
        lockJourney: vi.fn(),
        logCreate,
        findReveals,
        tx: {
            worldPosition: { upsert: vi.fn() },
            worldReveal: { findMany: findReveals, createMany: vi.fn() },
            worldTravelLog: { create: logCreate },
        },
    };
});

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignRuntimeWrite: (_id: string, run: (tx: unknown) => unknown) =>
        run(m.tx),
}));
vi.mock('@/lib/server/world/map/store', () => ({ listWorldMaps: vi.fn() }));
vi.mock('@/lib/server/world/lock', () => ({
    lockActiveSession: m.activeSession,
    lockJourney: m.lockJourney,
}));

import { commitTravel, writeRestLog } from '@/lib/server/world/travel/store';

const travelArgs = () => ({
    campaignId: 'c1',
    userId: 'u1',
    dest: { id: 'm1', revealRadius: 0.1, width: 100, height: 100 },
    plan: {
        moves: [{ characterId: 'h1', to: { x: 0.5, y: 0.5 } }],
        reveals: [],
    },
    positions: new Map(),
    rest: 'none' as const,
    toMarkerId: null,
    kind: 'travel' as const,
});

beforeEach(() => {
    vi.clearAllMocks();
    m.findReveals.mockResolvedValue([]);
    m.lockJourney.mockResolvedValue({ map: true, marker: false });
});

describe('travel log session stamp', () => {
    it('commitTravel stamps the active session', async () => {
        m.activeSession.mockResolvedValue('s1');

        await commitTravel(travelArgs() as never);

        expect(m.logCreate.mock.calls[0][0].data.sessionId).toBe('s1');
    });

    it('commitTravel writes null without an active session', async () => {
        m.activeSession.mockResolvedValue(null);

        await commitTravel(travelArgs() as never);

        expect(m.logCreate.mock.calls[0][0].data.sessionId).toBeNull();
    });

    it('writeRestLog stamps the active session and null without one', async () => {
        const args = {
            campaignId: 'c1',
            userId: 'u1',
            mapId: 'm1',
            kind: 'short' as const,
            characterIds: ['h1'],
            at: { x: 0.1, y: 0.2 },
        };

        m.activeSession.mockResolvedValue('s2');
        await writeRestLog(args);
        m.activeSession.mockResolvedValue(null);
        await writeRestLog(args);

        expect(m.logCreate.mock.calls[0][0].data.sessionId).toBe('s2');
        expect(m.logCreate.mock.calls[1][0].data.sessionId).toBeNull();
    });

    it('commitTravel answers 404 when the destination map is gone', async () => {
        m.activeSession.mockResolvedValue(null);
        m.lockJourney.mockResolvedValue({ map: false, marker: false });

        await expect(commitTravel(travelArgs() as never)).rejects.toMatchObject({
            status: 404,
        });
        expect(m.tx.worldPosition.upsert).not.toHaveBeenCalled();
    });
});
