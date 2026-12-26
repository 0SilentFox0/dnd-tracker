import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const db = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }));

fakeModule('@/lib/db', () => ({
    prisma: { feedback: { findMany: db.findMany, findUnique: db.findUnique } },
}));

import { FEEDBACK_PAGE_SIZE } from '@/lib/constants/platform/feedback';
import { getFeedback, listFeedback } from '@/lib/server/feedback/service';

const row = (id: string, extra = {}) => ({
    id,
    message: 'm',
    attachments: [],
    status: 'todo',
    createdAt: new Date(),
    user: { id: 'u', email: 'e', displayName: 'n' },
    ...extra,
});

beforeEach(() => {
    db.findMany.mockReset();
    db.findUnique.mockReset();
});

describe('listFeedback', () => {
    it('returns no cursor when everything fits one page', async () => {
        db.findMany.mockResolvedValue([row('a'), row('b')]);

        const page = await listFeedback();

        expect(page.items).toHaveLength(2);
        expect(page.next).toBeNull();
    });

    it('fetches one extra row to decide the next cursor', async () => {
        db.findMany.mockResolvedValue(
            Array.from({ length: FEEDBACK_PAGE_SIZE + 1 }, (_, i) =>
                row(`r${i}`)
            )
        );

        const page = await listFeedback('c0');

        expect(page.items).toHaveLength(FEEDBACK_PAGE_SIZE);
        expect(page.next).toBe(`r${FEEDBACK_PAGE_SIZE - 1}`);
        expect(db.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                take: FEEDBACK_PAGE_SIZE + 1,
                cursor: { id: 'c0' },
                skip: 1,
            })
        );
    });

    it('normalizes unknown status and bad attachments', async () => {
        db.findMany.mockResolvedValue([
            row('a', { status: 'weird', attachments: ['p', 3, null] }),
        ]);

        const [item] = (await listFeedback()).items;

        expect(item.status).toBe('todo');
        expect(item.attachments).toEqual(['p']);
    });
});

describe('getFeedback', () => {
    it('normalizes like the list', async () => {
        db.findUnique.mockResolvedValue(row('a', { status: 'weird' }));

        expect((await getFeedback('a'))?.status).toBe('todo');
    });

    it('returns null for an unknown id', async () => {
        db.findUnique.mockResolvedValue(null);

        expect(await getFeedback('x')).toBeNull();
    });
});
