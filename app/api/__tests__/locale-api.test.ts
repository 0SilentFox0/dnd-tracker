import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, PUT } from '@/app/api/locale/route';
import { getSessionUserId } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/auth', () => ({ getSessionUserId: vi.fn() }));
fakeModule('@/lib/db', () => ({
    prisma: { user: { findUnique: vi.fn(), updateMany: vi.fn() } },
}));

const get = (cookie?: string) =>
    new Request(
        'http://x/api/locale',
        cookie ? { headers: { cookie } } : undefined
    );

const put = (body: unknown) =>
    new Request('http://x/api/locale', {
        method: 'PUT',
        body: JSON.stringify(body),
    });

describe('/api/locale', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getSessionUserId).mockResolvedValue(null);
    });

    it('PUT без сесії ставить cookie і не чіпає БД', async () => {
        const res = await PUT(put({ locale: 'en' }));

        expect(res.status).toBe(200);
        expect(res.headers.get('set-cookie')).toContain('NEXT_LOCALE=en');
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PUT із сесією зберігає locale у БД', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');

        const res = await PUT(put({ locale: 'uk' as const }));

        expect(res.status).toBe(200);
        expect(prisma.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { locale: 'uk' as const, timeZone: undefined },
        });
    });

    it('PUT з невалідним locale — 400', async () => {
        expect((await PUT(put({ locale: 'fr' }))).status).toBe(400);
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('GET з User.locale=en ставить cookie', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            locale: 'en',
        } as never);

        const res = await GET(get());

        expect(await res.json()).toEqual({ locale: 'en', timeZone: null });
        expect(res.headers.get('set-cookie')).toContain('NEXT_LOCALE=en');
    });

    it('GET з User.locale=null не ставить cookie', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            locale: null,
        } as never);

        const res = await GET(get());

        expect(await res.json()).toEqual({ locale: null, timeZone: null });
        expect(res.headers.get('set-cookie')).toBeNull();
    });

    it('GET: профіль null + cookie en — зберігає мову в профіль і не ставить cookie', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            locale: null,
        } as never);

        const res = await GET(get('NEXT_LOCALE=en'));

        expect(prisma.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1', locale: null },
            data: { locale: 'en' },
        });
        expect(await res.json()).toEqual({ locale: null, timeZone: null });
    });

    it('PUT: secure cookie для https і x-forwarded-proto', async () => {
        const https = await PUT(
            new Request('https://x/api/locale', {
                method: 'PUT',
                body: JSON.stringify({ locale: 'en' }),
            })
        );

        const proxied = await PUT(
            new Request('http://x/api/locale', {
                method: 'PUT',
                body: JSON.stringify({ locale: 'en' }),
                headers: { 'x-forwarded-proto': 'https' },
            })
        );

        const local = await PUT(put({ locale: 'en' }));

        expect(https.headers.get('set-cookie')).toMatch(/secure/i);
        expect(proxied.headers.get('set-cookie')).toMatch(/secure/i);
        expect(local.headers.get('set-cookie')).not.toMatch(/secure/i);
    });

    it('GET без сесії не читає БД', async () => {
        const res = await GET(get());

        expect(res.headers.get('set-cookie')).toBeNull();
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('GET повертає профільну timeZone', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            locale: 'en',
            timeZone: 'Asia/Tokyo',
        } as never);

        expect(await (await GET(get())).json()).toEqual({
            locale: 'en',
            timeZone: 'Asia/Tokyo',
        });
    });

    it('PUT timeZone пише профіль і не чіпає cookie мови', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');

        const res = await PUT(put({ timeZone: 'Asia/Tokyo' }));

        expect(res.status).toBe(200);
        expect(prisma.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { locale: undefined, timeZone: 'Asia/Tokyo' },
        });
        expect(res.headers.get('set-cookie')).toBeNull();
    });

    it('PUT timeZone null скидає профільну зону', async () => {
        vi.mocked(getSessionUserId).mockResolvedValue('u1');

        await PUT(put({ timeZone: null }));

        expect(prisma.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { locale: undefined, timeZone: null },
        });
    });

    it('PUT з невалідною зоною або порожнім тілом — 400', async () => {
        const res = await PUT(put({ timeZone: 'Not/AZone' }));

        expect(res.status).toBe(400);
        expect((await PUT(put({}))).status).toBe(400);
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('PUT timeZone для гостя — 200 без запису', async () => {
        expect((await PUT(put({ timeZone: 'Asia/Tokyo' }))).status).toBe(200);
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });
});
