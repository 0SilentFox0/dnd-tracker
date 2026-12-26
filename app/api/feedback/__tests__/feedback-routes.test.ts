import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    user: vi.fn(),
    rate: vi.fn(),
    verify: vi.fn(),
    submit: vi.fn(),
    ticket: vi.fn(),
    admin: vi.fn(),
    list: vi.fn(),
    get: vi.fn(),
    update: vi.fn(),
    urls: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUserOptional: mocks.user }));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: mocks.rate,
    rateLimitResponse: () => NextResponse.json({}, { status: 429 }),
}));
vi.mock('@/lib/utils/api/access/require-platform-admin', () => ({
    requirePlatformAdmin: mocks.admin,
}));
vi.mock('@/lib/server/feedback/storage', () => ({
    verifyFeedbackAttachments: mocks.verify,
    createFeedbackUploadTicket: mocks.ticket,
    createFeedbackImageUrls: mocks.urls,
}));
vi.mock('@/lib/server/feedback/service', () => ({
    submitFeedback: mocks.submit,
    listFeedback: mocks.list,
    getFeedback: mocks.get,
    updateFeedbackStatus: mocks.update,
}));

import { GET as adminGet, PATCH } from '@/app/api/admin/feedback/[id]/route';
import { GET as adminList } from '@/app/api/admin/feedback/route';
import { POST as submit } from '@/app/api/feedback/route';
import { POST as upload } from '@/app/api/feedback/upload/route';

const post = (url: string, body: unknown) =>
    new Request(`http://localhost${url}`, {
        method: 'POST',
        body: JSON.stringify(body),
    });

beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.user.mockResolvedValue({ id: 'u1' });
    mocks.rate.mockResolvedValue({ allowed: true });
    mocks.verify.mockResolvedValue(true);
    mocks.admin.mockResolvedValue({ userId: 'owner' });
});

describe('POST /api/feedback', () => {
    it('401 without a session', async () => {
        mocks.user.mockResolvedValue(null);

        expect(
            (
                await submit(
                    post('/api/feedback', { message: 'x', attachments: [] })
                )
            ).status
        ).toBe(401);
    });

    it('429 when rate limited', async () => {
        mocks.rate.mockResolvedValue({ allowed: false });

        expect(
            (
                await submit(
                    post('/api/feedback', { message: 'x', attachments: [] })
                )
            ).status
        ).toBe(429);
        expect(mocks.submit).not.toHaveBeenCalled();
    });

    it('400 on an empty message', async () => {
        expect(
            (
                await submit(
                    post('/api/feedback', { message: '  ', attachments: [] })
                )
            ).status
        ).toBe(400);
    });

    it('400 with the attachment error key when verification fails', async () => {
        mocks.verify.mockResolvedValue(false);

        const res = await submit(
            post('/api/feedback', { message: 'x', attachments: ['u1/a.png'] })
        );

        expect(res.status).toBe(400);
        expect((await res.json()).errorKey).toBe(
            'errors.feedbackAttachmentInvalid'
        );
        expect(mocks.submit).not.toHaveBeenCalled();
    });

    it('201 stores the trimmed message for the user', async () => {
        mocks.submit.mockResolvedValue({ id: 'f1' });

        const res = await submit(
            post('/api/feedback', { message: ' hi ', attachments: [] })
        );

        expect(res.status).toBe(201);
        expect(mocks.submit).toHaveBeenCalledWith('u1', 'hi', []);
    });
});

describe('POST /api/feedback/upload', () => {
    it('401 without a session', async () => {
        mocks.user.mockResolvedValue(null);

        expect(
            (
                await upload(
                    post('/api/feedback/upload', { contentType: 'image/png' })
                )
            ).status
        ).toBe(401);
    });

    it('400 for a non-image type', async () => {
        expect(
            (
                await upload(
                    post('/api/feedback/upload', { contentType: 'image/gif' })
                )
            ).status
        ).toBe(400);
        expect(mocks.ticket).not.toHaveBeenCalled();
    });

    it('returns a ticket for an allowed type', async () => {
        mocks.ticket.mockResolvedValue({
            bucket: 'b',
            path: 'u1/a.png',
            token: 't',
        });

        const res = await upload(
            post('/api/feedback/upload', { contentType: 'image/png' })
        );

        expect(res.status).toBe(200);
        expect(mocks.ticket).toHaveBeenCalledWith('u1', 'image/png');
    });
});

describe('admin feedback routes', () => {
    const hidden = () =>
        mocks.admin.mockResolvedValue(
            NextResponse.json({ error: 'nf' }, { status: 404 })
        );

    it('list hides from a non-admin', async () => {
        hidden();

        expect(
            (await adminList(new Request('http://localhost/x'))).status
        ).toBe(404);
        expect(mocks.list).not.toHaveBeenCalled();
    });

    it('list passes the cursor and exposes only attachment counts', async () => {
        mocks.list.mockResolvedValue({
            items: [{ id: 'f1', attachments: ['a', 'b'], message: 'm' }],
            next: 'f1',
        });

        const res = await adminList(
            new Request('http://localhost/x?cursor=c0')
        );

        expect(mocks.list).toHaveBeenCalledWith('c0');
        expect(await res.json()).toEqual({
            items: [{ id: 'f1', message: 'm', attachmentCount: 2 }],
            next: 'f1',
        });
    });

    it('detail 404 for an unknown id', async () => {
        mocks.get.mockResolvedValue(null);

        expect(
            (
                await adminGet(new Request('http://localhost/x'), {
                    params: Promise.resolve({ id: 'x' }),
                })
            ).status
        ).toBe(404);
    });

    it('detail labels attachments with signed urls', async () => {
        mocks.get.mockResolvedValue({ id: 'f1', attachments: ['p1', 'p2'] });
        mocks.urls.mockResolvedValue(['https://s/1', null]);

        const res = await adminGet(new Request('http://localhost/x'), {
            params: Promise.resolve({ id: 'f1' }),
        });

        expect((await res.json()).attachments).toEqual([
            { label: '[Image #1]', url: 'https://s/1' },
            { label: '[Image #2]', url: null },
        ]);
    });

    it('patch rejects an unknown status', async () => {
        const res = await PATCH(
            new Request('http://localhost/x', {
                method: 'PATCH',
                body: JSON.stringify({ status: 'bogus' }),
            }),
            { params: Promise.resolve({ id: 'f1' }) }
        );

        expect(res.status).toBe(400);
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('patch updates the status', async () => {
        mocks.update.mockResolvedValue({ id: 'f1', status: 'done' });

        const res = await PATCH(
            new Request('http://localhost/x', {
                method: 'PATCH',
                body: JSON.stringify({ status: 'done' }),
            }),
            { params: Promise.resolve({ id: 'f1' }) }
        );

        expect(res.status).toBe(200);
        expect(mocks.update).toHaveBeenCalledWith('f1', 'done');
    });
});
