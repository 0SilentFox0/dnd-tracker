import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    commitUserAvatar,
    removeUserAvatar,
} from '@/lib/server/users/avatar';

const updateUserById = vi.fn();

const list = vi.fn();

const remove = vi.fn();

const base = 'https://p.supabase.co/storage/v1/object/public/user-avatars';

const id = (c: string) => c.repeat(32);

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        auth: { admin: { updateUserById } },
        storage: {
            from: () => ({
                list,
                remove,
                createSignedUploadUrl: vi.fn(),
                getPublicUrl: (path: string) => ({
                    data: { publicUrl: `${base}/${path}` },
                }),
            }),
            listBuckets: vi
                .fn()
                .mockResolvedValue({ data: [{ name: 'user-avatars' }], error: null }),
            updateBucket: vi.fn().mockResolvedValue({ error: null }),
            createBucket: vi.fn().mockResolvedValue({ error: null }),
        },
    }),
}));

beforeEach(() => {
    vi.stubEnv('STORAGE_DELETE', 'true');
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://p.supabase.co');
    updateUserById.mockResolvedValue({ error: null });
    remove.mockResolvedValue({ error: null });
    list.mockResolvedValue({ data: [], error: null });
});

describe('commitUserAvatar', () => {
    it('rejects a url under another user and writes nothing', async () => {
        const r = await commitUserAvatar('u1', `${base}/u2/${id('a')}.webp`);

        expect(r.ok).toBe(false);
        expect(updateUserById).not.toHaveBeenCalled();
    });

    it.each([
        ['a foreign host', `https://evil.example/storage/v1/object/public/user-avatars/u1/${id('a')}.webp`],
        ['another bucket', `https://p.supabase.co/storage/v1/object/public/other/u1/${id('a')}.webp`],
        ['a traversal path', `${base}/u1/../u2/${id('a')}.webp`],
        ['a bad object name', `${base}/u1/avatar.webp`],
        ['a non-allowed extension', `${base}/u1/${id('a')}.png`],
    ])('rejects %s', async (_n, url) => {
        const r = await commitUserAvatar('u1', url);

        expect(r).toEqual({ ok: false, message: API_ERRORS.INVALID_BODY });
        expect(updateUserById).not.toHaveBeenCalled();
    });

    it('accepts a jpeg object', async () => {
        const r = await commitUserAvatar('u1', `${base}/u1/${id('a')}.jpg`);

        expect(r.ok).toBe(true);
    });

    it('stores the url and removes the older objects', async () => {
        const url = `${base}/u1/${id('a')}.webp`;

        const old = new Date(Date.now() - 3_600_000).toISOString();

        list.mockResolvedValue({
            data: [
                { name: `${id('a')}.webp`, created_at: old },
                { name: `${id('b')}.webp`, created_at: old },
            ],
            error: null,
        });

        const r = await commitUserAvatar('u1', url);

        expect(r).toEqual({ ok: true, value: { avatarUrl: url } });
        expect(updateUserById).toHaveBeenCalledTimes(1);
        expect(updateUserById).toHaveBeenCalledWith('u1', {
            user_metadata: { custom_avatar_url: url },
        });
        expect(remove).toHaveBeenCalledWith([`u1/${id('b')}.webp`]);
    });

    it('keeps recent, unstamped and the committed objects (cross-tab race)', async () => {
        const now = Date.now();

        const at = (ms: number) => new Date(now - ms).toISOString();

        list.mockResolvedValue({
            data: [
                { name: `${id('a')}.webp`, created_at: at(3_600_000) },
                { name: `${id('b')}.webp`, created_at: at(60_000) },
                { name: `${id('c')}.webp`, created_at: at(3_600_000), updated_at: at(1_000) },
                { name: `${id('d')}.webp` },
                { name: `${id('e')}.webp`, created_at: at(3_600_000) },
            ],
            error: null,
        });

        await commitUserAvatar('u1', `${base}/u1/${id('a')}.webp`);

        expect(remove).toHaveBeenCalledWith([`u1/${id('e')}.webp`]);
    });

    it('keeps the new object when the metadata write fails', async () => {
        updateUserById.mockResolvedValue({ error: { message: 'boom' } });

        const r = await commitUserAvatar('u1', `${base}/u1/${id('a')}.webp`);

        expect(r).toEqual({ ok: false, message: API_ERRORS.INTERNAL });
        expect(remove).not.toHaveBeenCalled();
    });
});

describe('removeUserAvatar', () => {
    it('clears the metadata and removes every object', async () => {
        list.mockResolvedValue({
            data: [{ name: `${id('a')}.webp` }, { name: `${id('b')}.webp` }],
            error: null,
        });

        const r = await removeUserAvatar('u1');

        expect(r).toEqual({ ok: true, value: { ok: true } });
        expect(updateUserById).toHaveBeenCalledWith('u1', {
            user_metadata: { custom_avatar_url: null },
        });
        expect(remove).toHaveBeenCalledWith([
            `u1/${id('a')}.webp`,
            `u1/${id('b')}.webp`,
        ]);
    });

    it('is ok on an empty folder', async () => {
        const r = await removeUserAvatar('u1');

        expect(r.ok).toBe(true);
        expect(remove).not.toHaveBeenCalled();
    });
});
