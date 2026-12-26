import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const db = vi.hoisted(() => ({
    spell: { deleteMany: vi.fn(async () => ({ count: 2 })) },
    spellProfile: { deleteMany: vi.fn() },
    unit: { findMany: vi.fn(async () => []) },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/content/detach-refs', () => ({
    detachRefs: vi.fn(),
}));

import { spellsResource } from '@/lib/server/content/resources/spells';
import type { Actor } from '@/lib/utils/api/access/actor';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
};

describe('spellsResource', () => {
    beforeEach(() => vi.clearAllMocks());

    it('remove drops only that spell profile; removeAll drops the campaign profiles', async () => {
        await spellsResource.remove(actor, { id: 's1' } as never);

        expect(db.spellProfile.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1', spellId: 's1' },
        });

        db.spellProfile.deleteMany.mockClear();

        expect(await spellsResource.removeAll?.(actor)).toBe(2);
        expect(db.spellProfile.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
        });
    });
});
