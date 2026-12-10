import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    DELETE as DELETE_IMAGE,
    PUT as PUT_IMAGE,
} from '@/app/api/account/dice-style/image/route';
import { POST as POST_TICKET } from '@/app/api/account/dice-style/image/ticket/route';
import { DELETE, GET, PUT } from '@/app/api/account/dice-style/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import * as server from '@/lib/server/users/dice-style';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { checkRateLimit } from '@/lib/utils/api/rate-limit';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireAuth: vi.fn() }));
vi.mock('@/lib/server/users/dice-style', () => ({
    getUserDiceStyle: vi.fn(),
    saveUserDiceStyle: vi.fn(),
    clearUserDiceStyle: vi.fn(),
    createUserDiceImageTicket: vi.fn(),
    commitUserDiceImage: vi.fn(),
    removeUserDiceImages: vi.fn(),
}));
vi.mock('@/lib/utils/api/rate-limit', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/api/rate-limit')>()),
    checkRateLimit: vi.fn(),
}));

const json = (method: string, body?: unknown) =>
    new Request('http://x/api', {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

const unauth = () =>
    NextResponse.json({ error: API_ERRORS.UNAUTHORIZED }, { status: 401 });

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({ userId: 'u1' } as never);
    vi.mocked(checkRateLimit).mockResolvedValue({ allowed: true } as never);
});

describe('unauthenticated', () => {
    it('401 on every account route', async () => {
        vi.mocked(requireAuth).mockResolvedValue(unauth());

        const res = await Promise.all([
            GET(),
            PUT(json('PUT', CLASSIC_DICE_STYLE)),
            DELETE(),
            POST_TICKET(json('POST', { contentType: 'image/webp' })),
            PUT_IMAGE(json('PUT', { url: 'https://x/a.webp' })),
            DELETE_IMAGE(),
        ]);

        expect(res.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 401]);
    });
});

describe('/api/account/dice-style', () => {
    it('GET returns null style when nothing is stored', async () => {
        vi.mocked(server.getUserDiceStyle).mockResolvedValue(null);

        const res = await GET();

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ style: null });
    });

    it('GET never 500s on a corrupt row (server parses it to null)', async () => {
        vi.mocked(server.getUserDiceStyle).mockResolvedValue(null);

        expect((await GET()).status).toBe(200);
    });

    it('PUT 400 with issues for an unknown material', async () => {
        const res = await PUT(
            json('PUT', { ...CLASSIC_DICE_STYLE, material: 'wood' })
        );

        expect(res.status).toBe(400);
        expect((await res.json()).issues).toBeDefined();
        expect(server.saveUserDiceStyle).not.toHaveBeenCalled();
    });

    it('PUT 400 when the server rejects a foreign image', async () => {
        vi.mocked(server.saveUserDiceStyle).mockResolvedValue({
            ok: false,
            message: API_ERRORS.INVALID_BODY,
        });

        expect((await PUT(json('PUT', CLASSIC_DICE_STYLE))).status).toBe(400);
    });

    it('PUT 404 when the user is missing', async () => {
        vi.mocked(server.saveUserDiceStyle).mockResolvedValue({
            ok: false,
            message: API_ERRORS.NOT_FOUND,
        });

        expect((await PUT(json('PUT', CLASSIC_DICE_STYLE))).status).toBe(404);
    });

    it('PUT echoes the style', async () => {
        vi.mocked(server.saveUserDiceStyle).mockResolvedValue({
            ok: true,
            value: CLASSIC_DICE_STYLE,
        });

        const res = await PUT(json('PUT', CLASSIC_DICE_STYLE));

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ style: CLASSIC_DICE_STYLE });
    });

    it('DELETE clears the style', async () => {
        vi.mocked(server.clearUserDiceStyle).mockResolvedValue({
            ok: true,
            value: { ok: true },
        });

        const res = await DELETE();

        expect(server.clearUserDiceStyle).toHaveBeenCalledWith('u1');
        expect(await res.json()).toEqual({ ok: true });
    });
});

describe('/api/account/dice-style/image', () => {
    it('ticket 429 when rate limited', async () => {
        vi.mocked(checkRateLimit).mockResolvedValue({
            allowed: false,
            retryAfterSeconds: 5,
        } as never);

        const res = await POST_TICKET(json('POST', { contentType: 'image/webp' }));

        expect(res.status).toBe(429);
        expect(server.createUserDiceImageTicket).not.toHaveBeenCalled();
    });

    it('ticket 400 for image/png', async () => {
        const res = await POST_TICKET(json('POST', { contentType: 'image/png' }));

        expect(res.status).toBe(400);
    });

    it('ticket returns the signed upload', async () => {
        const ticket = { bucket: 'b', path: 'p', token: 't' };

        vi.mocked(server.createUserDiceImageTicket).mockResolvedValue({
            ok: true,
            value: ticket,
        } as never);

        const res = await POST_TICKET(json('POST', { contentType: 'image/webp' }));

        expect(await res.json()).toEqual(ticket);
    });

    it('commit 400 for a foreign url', async () => {
        vi.mocked(server.commitUserDiceImage).mockResolvedValue({
            ok: false,
            message: API_ERRORS.INVALID_BODY,
        });

        const res = await PUT_IMAGE(json('PUT', { url: 'https://evil/a.webp' }));

        expect(res.status).toBe(400);
    });

    it('commit returns imageUrl', async () => {
        vi.mocked(server.commitUserDiceImage).mockResolvedValue({
            ok: true,
            value: { imageUrl: 'https://x/a.webp' },
        });

        const res = await PUT_IMAGE(json('PUT', { url: 'https://x/a.webp' }));

        expect(await res.json()).toEqual({ imageUrl: 'https://x/a.webp' });
    });

    it('DELETE removes the images', async () => {
        const res = await DELETE_IMAGE();

        expect(server.removeUserDiceImages).toHaveBeenCalledWith('u1');
        expect(await res.json()).toEqual({ ok: true });
    });
});
