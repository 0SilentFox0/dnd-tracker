import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    findMany: vi.fn(),
}));

fakeModule('@/lib/db', () => ({
    prisma: { feedback: { findMany: m.findMany } },
}));
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: { from: () => ({ list: m.list, remove: m.remove }) },
    }),
}));

import { sweepOrphanFeedbackImages } from '@/lib/server/feedback/sweep';

const NOW = new Date('2026-12-07T12:00:00Z');

const old = '2026-12-01T00:00:00Z';

const fresh = '2026-12-07T11:00:00Z';

beforeEach(() => {
    vi.stubEnv('STORAGE_DELETE', 'true');
    Object.values(m).forEach((fn) => fn.mockReset());
    m.remove.mockResolvedValue({ error: null });
    m.list.mockImplementation(async (prefix: string) =>
        prefix === ''
            ? { data: [{ name: 'u1' }], error: null }
            : {
                  data: [
                      { name: 'used.png', created_at: old },
                      { name: 'orphan.png', created_at: old },
                      { name: 'new.png', created_at: fresh },
                  ],
                  error: null,
              }
    );
});

describe('sweepOrphanFeedbackImages', () => {
    it('removes only old files no feedback references', async () => {
        m.findMany.mockResolvedValue([{ attachments: ['u1/used.png'] }]);

        const result = await sweepOrphanFeedbackImages(NOW);

        expect(m.remove).toHaveBeenCalledWith(['u1/orphan.png']);
        expect(result).toEqual({ deleted: 1, failed: 0 });
    });

    it('looks past the first thousand files of a folder', async () => {
        const files = Array.from({ length: 1001 }, (_, i) => ({
            name: `f${i}.png`,
            created_at: old,
        }));

        m.list.mockImplementation(
            async (prefix: string, { limit, offset = 0 }) => ({
                data:
                    prefix === ''
                        ? [{ name: 'u1' }]
                        : files.slice(offset, offset + limit),
                error: null,
            })
        );
        m.findMany.mockResolvedValue([]);

        expect(await sweepOrphanFeedbackImages(NOW)).toEqual({
            deleted: 1001,
            failed: 0,
        });

        const removed = m.remove.mock.calls.flatMap(([paths]) => paths);

        expect(removed).toHaveLength(1001);
        expect(removed).toContain('u1/f1000.png');
    });

    it('does nothing before the first upload creates the bucket', async () => {
        m.list.mockResolvedValue({
            data: null,
            error: new Error('Bucket not found'),
        });

        expect(await sweepOrphanFeedbackImages(NOW)).toEqual({
            deleted: 0,
            failed: 0,
        });
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('rejects when Storage does not answer or does not delete', async () => {
        m.list.mockResolvedValueOnce({ data: null, error: new Error('503') });
        await expect(sweepOrphanFeedbackImages(NOW)).rejects.toThrow('503');

        m.findMany.mockResolvedValue([]);
        m.remove.mockResolvedValue({ error: new Error('denied') });
        await expect(sweepOrphanFeedbackImages(NOW)).rejects.toThrow('denied');
    });

    it('counts a folder it could not list', async () => {
        m.list
            .mockResolvedValueOnce({ data: [{ name: 'u1' }], error: null })
            .mockResolvedValueOnce({ data: null, error: new Error('503') });

        expect(await sweepOrphanFeedbackImages(NOW)).toEqual({
            deleted: 0,
            failed: 1,
        });
    });

    it('removes nothing once the run gave up on it', async () => {
        const abort = new AbortController();

        m.findMany.mockImplementation(async () => {
            abort.abort();

            return [];
        });

        await expect(
            sweepOrphanFeedbackImages(NOW, abort.signal)
        ).rejects.toThrow();
        expect(m.remove).not.toHaveBeenCalled();
    });
});
