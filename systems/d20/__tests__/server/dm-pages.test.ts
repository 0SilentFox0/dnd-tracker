import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    gameClass: { findFirst: vi.fn() },
    background: { findFirst: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));

import {
    backgroundsDmPage,
    classesDmPage,
} from '@/systems/d20/server/dm-pages';

const pages = [
    ['classes', classesDmPage, db.gameClass.findFirst],
    ['backgrounds', backgroundsDmPage, db.background.findFirst],
] as const;

describe.each(pages)('dm page of %s', (_, resolve, findFirst) => {
    beforeEach(() => findFirst.mockReset());

    it('is a list without a segment and reads nothing', async () => {
        expect(await resolve({ campaignId: 'c1', rest: [] })).toEqual({
            view: { type: 'list' },
        });
        expect(findFirst).not.toHaveBeenCalled();
    });

    it('gives the row of this campaign to the form', async () => {
        findFirst.mockResolvedValue({ id: 'x', name: 'Name' });

        expect(await resolve({ campaignId: 'c1', rest: ['x'] })).toMatchObject({
            view: { type: 'edit', id: 'x' },
            data: { id: 'x', name: 'Name' },
        });
        expect(findFirst).toHaveBeenCalledWith({
            where: { id: 'x', campaignId: 'c1' },
        });
    });

    it('is nothing for a missing row or a deeper path', async () => {
        findFirst.mockResolvedValue(null);

        expect(await resolve({ campaignId: 'c1', rest: ['x'] })).toBeNull();
        expect(await resolve({ campaignId: 'c1', rest: ['x', 'y'] })).toBeNull();
    });
});
