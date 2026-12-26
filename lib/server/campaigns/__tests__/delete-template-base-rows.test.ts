import { describe, expect, it, vi } from 'vitest';

import { deleteTemplateBaseRows } from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';

describe('deleteTemplateBaseRows', () => {
    it('also deletes the published unit profile rows', async () => {
        const deleteMany = vi.fn(async () => ({}));

        const tx = new Proxy(
            { unitProfileRelease: { deleteMany } },
            { get: (t, k) => (t as never)[k] ?? { deleteMany: async () => ({}) } }
        );

        await deleteTemplateBaseRows(tx as never, ['t1']);

        expect(deleteMany).toHaveBeenCalledWith({
            where: { sourceCampaignId: { in: ['t1'] } },
        });
    });

    it('also deletes the published spell profile rows', async () => {
        const deleteMany = vi.fn(async () => ({}));

        const tx = new Proxy(
            { spellProfileRelease: { deleteMany } },
            { get: (t, k) => (t as never)[k] ?? { deleteMany: async () => ({}) } }
        );

        await deleteTemplateBaseRows(tx as never, ['t1']);

        expect(deleteMany).toHaveBeenCalledWith({
            where: { sourceCampaignId: { in: ['t1'] } },
        });
    });

    it('does nothing without templates', async () => {
        const deleteMany = vi.fn();

        await deleteTemplateBaseRows(
            { unitProfileRelease: { deleteMany } } as never,
            []
        );

        expect(deleteMany).not.toHaveBeenCalled();
    });
});
