import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    campaigns: vi.fn(),
    users: vi.fn(),
    referenced: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findMany: m.campaigns },
        user: { findMany: m.users },
    },
}));
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: {
            from: (bucket: string) => ({
                list: (prefix: string) => m.list(bucket, prefix),
                remove: (paths: string[]) => m.remove(bucket, paths),
            }),
        },
    }),
}));
vi.mock('../object-references', () => ({ referencedObjectNames: m.referenced }));

import { sweepOrphanUploads } from '../orphan-sweep';

import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/upload-limits';

const NOW = Date.parse('2026-12-23T03:00:00Z');

const iso = (ageMs: number) => new Date(NOW - ageMs).toISOString();

const old = iso(UPLOAD_ORPHAN_MIN_AGE_MS + 1);

const name = (c: string, ext = 'mp3') => `${c.repeat(32)}.${ext}`;

const file = (n: string, created_at = old, updated_at = created_at) => ({
    id: n,
    name: n,
    created_at,
    updated_at,
});

const folder = (n: string) => ({ id: null, name: n });

const storage = (tree: Record<string, unknown[]>) =>
    m.list.mockImplementation(async (_bucket: string, prefix: string) => ({
        data: tree[prefix] ?? [],
        error: null,
    }));

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('UPLOAD_SWEEP_DELETE', 'true');
    m.remove.mockResolvedValue({ error: null });
    m.referenced.mockResolvedValue(new Set());
    m.campaigns.mockImplementation(async ({ where }) =>
        where.id.in.filter((id: string) => id !== 'gone').map((id: string) => ({ id }))
    );
});

describe('sweepOrphanUploads', () => {
    it('removes only old files that nothing references', async () => {
        storage({
            '': [folder('c1')],
            c1: [
                file(name('a')),
                file(name('b')),
                file(name('c'), iso(UPLOAD_ORPHAN_MIN_AGE_MS - 1000)),
            ],
        });
        m.referenced.mockResolvedValue(new Set([name('b')]));

        expect(await sweepOrphanUploads('battle-music', NOW)).toEqual({
            orphans: 1,
            deleted: 1,
            failed: 0,
        });
        expect(m.referenced).toHaveBeenCalledWith([name('a'), name('b')]);
        expect(m.remove).toHaveBeenCalledExactlyOnceWith('battle-music', [
            `c1/${name('a')}`,
        ]);
    });

    it.each(['', 'false', '1'])(
        'only reports while deletion is not switched on (%j)',
        async (value) => {
            vi.stubEnv('UPLOAD_SWEEP_DELETE', value);
            storage({ '': [folder('c1')], c1: [file(name('a'))] });

            expect(await sweepOrphanUploads('world-maps', NOW)).toEqual({
                orphans: 1,
                deleted: 0,
                failed: 0,
            });
            expect(m.remove).not.toHaveBeenCalled();
        }
    );

    it('leaves alone files with other names, nested folders, recent changes and files without a date', async () => {
        storage({
            '': [folder('c1')],
            c1: [
                folder('terrain'),
                file('cover.webp'),
                file(name('a', 'webp'), old, iso(0)),
                { id: 'x', name: name('b', 'webp') },
            ],
        });

        expect(await sweepOrphanUploads('world-maps', NOW)).toEqual({
            orphans: 0,
            deleted: 0,
            failed: 0,
        });
        expect(m.referenced).not.toHaveBeenCalled();
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('does not open folders of owners this database does not know', async () => {
        storage({
            '': [folder('gone'), folder('c1'), file('loose.txt')],
            gone: [file(name('a'))],
        });

        await sweepOrphanUploads('scene-slides', NOW);

        expect(m.list.mock.calls.map(([, prefix]) => prefix)).toEqual([
            '',
            'c1',
        ]);
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('looks owners of personal buckets up among users', async () => {
        storage({ '': [folder('u1')], u1: [file(name('a'))] });
        m.users.mockResolvedValue([{ id: 'u1' }]);

        expect(await sweepOrphanUploads('soundboard', NOW)).toEqual({
            orphans: 1,
            deleted: 1,
            failed: 0,
        });
        expect(m.campaigns).not.toHaveBeenCalled();
    });

    it('counts an owner it could not list and sweeps the others', async () => {
        m.list.mockImplementation(async (_b: string, prefix: string) => {
            if (prefix === '')
                return { data: [folder('c1'), folder('c2')], error: null };

            return prefix === 'c1'
                ? { data: null, error: new Error('503') }
                : { data: [file(name('a'))], error: null };
        });

        expect(await sweepOrphanUploads('battle-maps', NOW)).toEqual({
            orphans: 1,
            deleted: 1,
            failed: 1,
        });
    });

    it('deletes nothing when the reference search fails', async () => {
        storage({ '': [folder('c1')], c1: [file(name('a'))] });
        m.referenced.mockRejectedValue(new Error('db down'));

        await expect(sweepOrphanUploads('battle-music', NOW)).rejects.toThrow(
            'db down'
        );
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('rejects when Storage refuses to delete', async () => {
        storage({ '': [folder('c1')], c1: [file(name('a'))] });
        m.remove.mockResolvedValue({ error: new Error('denied') });

        await expect(sweepOrphanUploads('battle-music', NOW)).rejects.toThrow(
            'denied'
        );
    });

    it('treats a bucket that was never created as empty', async () => {
        m.list.mockResolvedValue({
            data: null,
            error: new Error('Bucket not found'),
        });

        expect(await sweepOrphanUploads('battle-music', NOW)).toEqual({
            orphans: 0,
            deleted: 0,
            failed: 0,
        });
    });
});
