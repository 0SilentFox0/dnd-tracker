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
        expect(result).toEqual({ feedbackImagesDeleted: 1 });
    });

    it('does nothing when the bucket cannot be listed', async () => {
        m.list.mockResolvedValue({ data: null, error: new Error('no bucket') });

        expect(await sweepOrphanFeedbackImages(NOW)).toEqual({
            feedbackImagesDeleted: 0,
        });
        expect(m.remove).not.toHaveBeenCalled();
    });
});
