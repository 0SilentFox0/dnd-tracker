import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    queryRaw: vi.fn(),
    findMany: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        $queryRaw: m.queryRaw,
        campaignLore: { findMany: m.findMany },
    },
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    listLoreFiles: m.list,
    removeLoreObjects: m.remove,
    listLocationFiles: vi.fn(),
    removeLocationObjects: vi.fn(),
}));

import {
    sweepAllOrphanLoreFiles,
    sweepOrphanLoreFiles,
} from '../file-sweep';

const used = `${'a'.repeat(32)}.webp`;

const orphan = `${'b'.repeat(32)}.webp`;

const fresh = `${'c'.repeat(32)}.webp`;

describe('lore file sweep', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.list.mockResolvedValue([
            { name: used, createdAt: 0 },
            { name: orphan, createdAt: 0 },
            { name: fresh, createdAt: Date.now() },
        ]);
        m.queryRaw.mockResolvedValue([{ name: used }]);
        m.findMany.mockResolvedValue([{ campaignId: 'c1' }]);
    });

    it('removes only old files that no lore mentions', async () => {
        expect(await sweepOrphanLoreFiles('c1')).toEqual({ deleted: 1 });
        expect(m.remove).toHaveBeenCalledWith('c1', [orphan]);
        expect(m.queryRaw.mock.calls[0][0].join('')).toContain(
            'campaign_lore'
        );
    });

    it('visits every campaign that has lore', async () => {
        await sweepAllOrphanLoreFiles();

        expect(m.list).toHaveBeenCalledWith('c1');
    });
});
