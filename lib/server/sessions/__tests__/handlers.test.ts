import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const m = vi.hoisted(() => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
    count: vi.fn(),
    findFirst: vi.fn(),
    startGame: vi.fn(),
    endGame: vi.fn(),
    endIfIdle: vi.fn(),
    getActive: vi.fn(),
    getDetail: vi.fn(),
    checkRateLimit: vi.fn(),
    callAvailability: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { worldSession: { count: m.count, findFirst: m.findFirst } },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: m.requireDM,
    requireCampaignAccess: m.requireCampaignAccess,
}));
vi.mock('@/lib/server/sessions/service', () => ({
    startGameSession: m.startGame,
    endGameSession: m.endGame,
    endIfIdle: m.endIfIdle,
    getActiveSession: m.getActive,
    getSessionDetail: m.getDetail,
}));
vi.mock('@/lib/server/call/availability', () => ({
    callAvailability: m.callAvailability,
}));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: m.checkRateLimit,
    rateLimitResponse: () => NextResponse.json({}, { status: 429 }),
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: async () => (key: string, v?: { n: number }) =>
        `${key}:${v?.n}`,
}));

import {
    activeSessionHandler,
    sessionDetailHandler,
    sessionEndHandler,
    sessionsStartHandler,
} from '../handlers';

import { WorldSessionError } from '@/lib/server/world/session-store';

const req = (body: unknown = {}) =>
    new Request('http://localhost/x', {
        method: 'POST',
        body: JSON.stringify(body),
    });

const forbidden = () =>
    NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 });

const world = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    name: 'Night',
    description: null,
    color: '#fff',
    startedAt: '2026-12-17T10:00:00.000Z',
    endedAt: null,
    endReason: null,
    active: true,
    ...over,
});

beforeEach(() => {
    vi.clearAllMocks();
    m.requireDM.mockResolvedValue({
        userId: 'u1',
        isDM: true,
        campaign: { id: 'c1', demoOwnerId: null },
    });
    m.requireCampaignAccess.mockResolvedValue({ userId: 'u1', isDM: false });
    m.checkRateLimit.mockResolvedValue({ allowed: true });
    m.count.mockResolvedValue(0);
});

describe('start', () => {
    it('answers 201 with the view and the translated default name (count + 1)', async () => {
        m.count.mockResolvedValue(2);
        m.startGame.mockResolvedValue(world({ name: 'defaultName:3' }));

        const res = await sessionsStartHandler(req(), 'c1');

        expect(res.status).toBe(201);
        expect(m.startGame).toHaveBeenCalledWith('c1', {
            name: 'defaultName:3',
            byUserId: 'u1',
        });
        expect(await res.json()).toEqual({
            id: 's1',
            name: 'defaultName:3',
            startedAt: '2026-12-17T10:00:00.000Z',
            endedAt: null,
            endReason: null,
        });
    });

    it('keeps a given name', async () => {
        m.startGame.mockResolvedValue(world());

        await sessionsStartHandler(req({ name: 'Heist' }), 'c1');

        expect(m.count).not.toHaveBeenCalled();
        expect(m.startGame.mock.calls[0][1].name).toBe('Heist');
    });

    it('is forbidden for a player', async () => {
        m.requireDM.mockResolvedValue(forbidden());

        expect((await sessionsStartHandler(req(), 'c1')).status).toBe(403);
        expect(m.startGame).not.toHaveBeenCalled();
    });

    it('is forbidden for a demo copy', async () => {
        m.requireDM.mockResolvedValue({
            userId: 'u1',
            isDM: true,
            campaign: { id: 'c1', demoOwnerId: 'u1' },
        });

        const res = await sessionsStartHandler(req(), 'c1');

        expect(res.status).toBe(403);
        expect((await res.json()).error).toBe(API_ERRORS.DEMO_FEATURE_DISABLED);
        expect(m.startGame).not.toHaveBeenCalled();
    });

    it('answers 429 when rate limited', async () => {
        m.checkRateLimit.mockResolvedValue({ allowed: false });

        expect((await sessionsStartHandler(req(), 'c1')).status).toBe(429);
        expect(m.startGame).not.toHaveBeenCalled();
    });

    it('answers 409 on a session conflict', async () => {
        m.startGame.mockRejectedValue(
            new WorldSessionError(API_ERRORS.WORLD_SESSION_CONFLICT)
        );

        const res = await sessionsStartHandler(req({ name: 'x' }), 'c1');

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBe(
            API_ERRORS.WORLD_SESSION_CONFLICT
        );
    });
});

describe('active', () => {
    beforeEach(() => {
        m.callAvailability.mockResolvedValue({
            configured: false,
            voice: false,
            video: false,
        });
    });

    it('lets a player read it', async () => {
        m.getActive.mockResolvedValue({
            id: 's1',
            name: 'Night',
            startedAt: new Date(0),
        });

        const res = await activeSessionHandler('c1');

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            session: {
                id: 's1',
                name: 'Night',
                startedAt: '1970-01-01T00:00:00.000Z',
            },
            call: { configured: false, voice: false, video: false },
        });
    });

    it('returns the call availability of the campaign', async () => {
        const campaign = { id: 'c1', kind: 'campaign', demoOwnerId: null };

        m.getActive.mockResolvedValue(null);
        m.requireCampaignAccess.mockResolvedValue({ userId: 'u1', campaign });
        m.callAvailability.mockResolvedValue({
            configured: true,
            voice: true,
            video: false,
        });

        const body = await (await activeSessionHandler('c1')).json();

        expect(m.callAvailability).toHaveBeenCalledWith(campaign);
        expect(body.call).toEqual({ configured: true, voice: true, video: false });
    });

    it('answers a null session when none is active', async () => {
        m.getActive.mockResolvedValue(null);

        expect((await (await activeSessionHandler('c1')).json()).session).toBe(
            null
        );
    });
});

describe('end', () => {
    it('is forbidden for a player', async () => {
        m.requireDM.mockResolvedValue(forbidden());

        expect((await sessionEndHandler(req(), 'c1', 's1')).status).toBe(403);
        expect(m.endGame).not.toHaveBeenCalled();
    });

    it("answers 404 for another campaign's session", async () => {
        m.findFirst.mockResolvedValue(null);

        const res = await sessionEndHandler(req(), 'c1', 'foreign');

        expect(m.findFirst.mock.calls[0][0].where).toEqual({
            id: 'foreign',
            campaignId: 'c1',
        });
        expect(res.status).toBe(404);
        expect(m.endGame).not.toHaveBeenCalled();
    });

    it('defaults the reason to dm', async () => {
        m.findFirst.mockResolvedValue({ id: 's1' });
        m.endGame.mockResolvedValue(world({ endedAt: 'x', endReason: 'dm' }));

        await sessionEndHandler(req(), 'c1', 's1');

        expect(m.endGame.mock.calls[0][2]).toBe('dm');
        expect(m.endIfIdle).not.toHaveBeenCalled();
    });

    it('answers 409 with lastActivityAt when idle is claimed but not true', async () => {
        const startedAt = new Date('2026-12-17T10:00:00.000Z');

        m.findFirst.mockResolvedValue({ id: 's1', startedAt, endedAt: null });
        m.endIfIdle.mockResolvedValue({
            ended: false,
            last: new Date('2026-12-17T10:40:00.000Z'),
        });

        const res = await sessionEndHandler(req({ reason: 'idle' }), 'c1', 's1');

        expect(res.status).toBe(409);
        expect(await res.json()).toEqual({
            error: API_ERRORS.SESSION_NOT_IDLE,
            lastActivityAt: '2026-12-17T10:40:00.000Z',
        });
        expect(m.endGame).not.toHaveBeenCalled();
    });

    it('ends through the idle re-check and returns the ended row without a re-read', async () => {
        const startedAt = new Date('2026-12-17T10:00:00.000Z');

        m.findFirst.mockResolvedValueOnce({ id: 's1', startedAt, endedAt: null });
        m.endIfIdle.mockResolvedValue({
            ended: true,
            last: startedAt,
            session: {
                id: 's1',
                name: 'Night',
                description: null,
                color: '#fff',
                startedAt: startedAt.toISOString(),
                endedAt: startedAt.toISOString(),
                endReason: 'idle',
                active: false,
            },
        });

        const res = await sessionEndHandler(req({ reason: 'idle' }), 'c1', 's1');

        expect(res.status).toBe(200);
        expect((await res.json()).endReason).toBe('idle');
        expect(m.findFirst).toHaveBeenCalledTimes(1);
        expect(m.endGame).not.toHaveBeenCalled();
    });

    it('rejects an unknown reason', async () => {
        const res = await sessionEndHandler(
            req({ reason: 'replaced' }),
            'c1',
            's1'
        );

        expect(res.status).toBe(400);
    });
});

describe('detail', () => {
    it('answers 404 when the service finds nothing', async () => {
        m.getDetail.mockResolvedValue(null);

        expect((await sessionDetailHandler('c1', 's1')).status).toBe(404);
    });

    it('is forbidden for a player', async () => {
        m.requireDM.mockResolvedValue(forbidden());

        expect((await sessionDetailHandler('c1', 's1')).status).toBe(403);
    });
});
