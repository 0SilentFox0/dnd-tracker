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

import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/platform/upload-limits';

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

type Tree = Record<string, unknown[]>;

const storage = (buckets: Record<string, Tree>) =>
    m.list.mockImplementation(async (bucket: string, prefix: string) => ({
        data: buckets[bucket]?.[prefix] ?? [],
        error: null,
    }));

const sweep = (signal?: AbortSignal) => sweepOrphanUploads({ now: NOW, signal });

beforeEach(() => {
    vi.stubEnv('STORAGE_DELETE', 'true');
    vi.resetAllMocks();
    vi.stubEnv('UPLOAD_SWEEP_DELETE', 'true');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    m.remove.mockResolvedValue({ error: null });
    m.referenced.mockResolvedValue(new Set());
    m.campaigns.mockImplementation(async ({ where }) =>
        where.id.in
            .filter((id: string) => id !== 'gone')
            .map((id: string) => ({ id }))
    );
    m.users.mockResolvedValue([]);
});

describe('sweepOrphanUploads', () => {
    it('removes only old files that nothing references', async () => {
        storage({
            'battle-music': {
                '': [folder('c1')],
                c1: [
                    file(name('a')),
                    file(name('b')),
                    file(name('c'), iso(UPLOAD_ORPHAN_MIN_AGE_MS - 1000)),
                ],
            },
        });
        m.referenced.mockResolvedValue(new Set([name('b')]));

        expect(await sweep()).toEqual({ orphans: 1, deleted: 1, failed: 0 });
        expect(m.remove).toHaveBeenCalledExactlyOnceWith('battle-music', [
            `c1/${name('a')}`,
        ]);
    });

    it('searches the database once for the files of all buckets', async () => {
        storage({
            'battle-music': { '': [folder('c1')], c1: [file(name('a'))] },
            'world-maps': { '': [folder('c1')], c1: [file(name('b', 'webp'))] },
            soundboard: { '': [folder('u1')], u1: [file(name('c'))] },
        });
        m.users.mockResolvedValue([{ id: 'u1' }]);
        m.referenced.mockResolvedValue(new Set([name('b', 'webp')]));

        expect(await sweep()).toEqual({ orphans: 2, deleted: 2, failed: 0 });
        expect(m.referenced).toHaveBeenCalledOnce();
        expect(m.referenced.mock.calls[0][0].toSorted()).toEqual([
            name('a'),
            name('b', 'webp'),
            name('c'),
        ]);
        expect(m.remove.mock.calls.toSorted()).toEqual([
            ['battle-music', [`c1/${name('a')}`]],
            ['soundboard', [`u1/${name('c')}`]],
        ]);
    });

    it.each(['', 'false', '1'])(
        'only reports while deletion is not switched on (%j)',
        async (value) => {
            vi.stubEnv('UPLOAD_SWEEP_DELETE', value);
            storage({
                'world-maps': { '': [folder('c1')], c1: [file(name('a'))] },
            });

            expect(await sweep()).toEqual({
                orphans: 1,
                deleted: 0,
                failed: 0,
            });
            expect(m.remove).not.toHaveBeenCalled();
        }
    );

    it('leaves alone files with other names, nested folders, recent changes and files without a date', async () => {
        storage({
            'world-maps': {
                '': [folder('c1')],
                c1: [
                    folder('terrain'),
                    file('cover.webp'),
                    file(name('a', 'webp'), old, iso(0)),
                    { id: 'x', name: name('b', 'webp') },
                ],
            },
        });

        expect(await sweep()).toEqual({ orphans: 0, deleted: 0, failed: 0 });
        expect(m.referenced).not.toHaveBeenCalled();
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('does not open folders of owners this database does not know', async () => {
        storage({
            'scene-slides': {
                '': [folder('gone'), folder('c1'), file('loose.txt')],
                gone: [file(name('a'))],
            },
        });

        await sweep();

        expect(
            m.list.mock.calls.filter(([, prefix]) => prefix !== '')
        ).toEqual([['scene-slides', 'c1']]);
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('looks owners of personal buckets up among users', async () => {
        storage({ soundboard: { '': [folder('u1')], u1: [file(name('a'))] } });
        m.users.mockResolvedValue([{ id: 'u1' }]);

        expect(await sweep()).toEqual({ orphans: 1, deleted: 1, failed: 0 });
        expect(
            m.campaigns.mock.calls.flatMap(([q]) => q.where.id.in)
        ).toEqual([]);
    });

    it('counts an owner or a bucket it could not list and sweeps the others', async () => {
        m.list.mockImplementation(async (bucket: string, prefix: string) => {
            if (bucket === 'scene-slides')
                return { data: null, error: new Error('503') };

            if (bucket !== 'battle-maps') return { data: [], error: null };

            if (prefix === '')
                return { data: [folder('c1'), folder('c2')], error: null };

            return prefix === 'c1'
                ? { data: null, error: new Error('503') }
                : { data: [file(name('a'))], error: null };
        });

        expect(await sweep()).toEqual({ orphans: 1, deleted: 1, failed: 2 });
    });

    it('deletes nothing when the reference search fails', async () => {
        storage({
            'battle-music': { '': [folder('c1')], c1: [file(name('a'))] },
        });
        m.referenced.mockRejectedValue(new Error('db down'));

        await expect(sweep()).rejects.toThrow('db down');
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('counts files Storage refuses to delete and goes on with the other buckets', async () => {
        storage({
            'battle-music': { '': [folder('c1')], c1: [file(name('a'))] },
            'world-maps': { '': [folder('c1')], c1: [file(name('b'))] },
        });
        m.remove.mockImplementation(async (bucket: string) => ({
            error: bucket === 'battle-music' ? new Error('denied') : null,
        }));

        expect(await sweep()).toEqual({ orphans: 2, deleted: 1, failed: 1 });
    });

    it('removes nothing when the run gave up on it during the search', async () => {
        const abort = new AbortController();

        storage({
            'battle-music': { '': [folder('c1')], c1: [file(name('a'))] },
        });
        m.referenced.mockImplementation(async () => {
            abort.abort();

            return new Set();
        });

        await expect(sweep(abort.signal)).rejects.toThrow();
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('stops between chunks when the run gives up on it', async () => {
        const abort = new AbortController();

        storage({
            'battle-music': { '': [folder('c1')], c1: [file(name('a'))] },
            'world-maps': { '': [folder('c1')], c1: [file(name('b'))] },
        });
        m.remove.mockImplementation(async () => {
            abort.abort();

            return { error: null };
        });

        await expect(sweep(abort.signal)).rejects.toThrow();
        expect(m.remove).toHaveBeenCalledOnce();
    });

    it('treats a bucket that was never created as empty', async () => {
        m.list.mockResolvedValue({
            data: null,
            error: new Error('Bucket not found'),
        });

        expect(await sweep()).toEqual({ orphans: 0, deleted: 0, failed: 0 });
    });
});
