import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
    applyCopy,
    buildCopyPlan,
    resolveTargets,
    exportCampaign,
    copyMaps,
} = vi.hoisted(() => ({
    copyMaps: vi.fn(),
    applyCopy: vi.fn(),
    buildCopyPlan: vi.fn(),
    resolveTargets: vi.fn(),
    exportCampaign: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => ({
    prisma: { campaignTrack: { count: async () => 0 } },
}));
vi.mock('@/lib/server/content/copy/apply', () => ({
    applyCopy,
    copyRowRef: (table: string, row: { id: string }, id?: string) => ({
        kind: table,
        ...(id === undefined ? {} : { id }),
        name: row.id,
    }),
}));
vi.mock('@/lib/server/content/copy/maps', () => ({ copyMaps }));
vi.mock('@/lib/server/content/copy/plan', () => ({ buildCopyPlan }));
vi.mock('@/lib/server/content/copy/targets', () => ({ resolveTargets }));
vi.mock('@/lib/server/templates/publish/export-campaign', () => ({
    exportCampaign,
    exportNames: exportCampaign,
}));

import { copyRequestSchema } from '@/lib/server/content/copy/schema';
import { copyContent } from '@/lib/server/content/copy/service';
import { BundleInvalidError } from '@/lib/server/templates/bundle';

const actor = {
    campaignId: 'src',
    userId: 'u',
    isDM: true,
    via: 'session',
    scopes: null,
} as never;

const plan = (skipped: unknown[] = []) => ({
    toCreate: [{ table: 'units', row: { id: 'x' } }],
    reused: [],
    skipped,
    warnings: [],
});

const applied = (skipped: unknown[] = []) => ({
    plan: plan(skipped),
    created: [{ kind: 'units', id: 'n', name: 'X' }],
});

const run = (dryRun?: boolean) =>
    copyContent({
        actor,
        items: [{ kind: 'units', ids: ['x'] }],
        targets: { all: true },
        dryRun,
    });

beforeEach(() => {
    vi.resetAllMocks();
    resolveTargets.mockResolvedValue([
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
    ]);
    exportCampaign.mockResolvedValue({});
    buildCopyPlan.mockResolvedValue(plan());
    applyCopy.mockResolvedValue(applied());
});

describe('copyContent', () => {
    it('a failing target does not affect the others', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        applyCopy
            .mockResolvedValueOnce(applied())
            .mockRejectedValueOnce(new Error('boom'));

        const { targets } = await run();

        expect(targets[0]).toMatchObject({ status: 'ok' });
        expect(targets[0].created).toHaveLength(1);
        expect(targets[1]).toMatchObject({
            status: 'failed',
            error: 'errors.internal',
            created: [],
        });
        expect(JSON.stringify(targets[1])).not.toContain('boom');
    });

    it('dryRun applies nothing', async () => {
        const { targets } = await run(true);

        expect(applyCopy).not.toHaveBeenCalled();
        expect(targets[0].created).toHaveLength(1);
        expect(targets[0].created[0]).not.toHaveProperty('id');
    });

    it('is partial when something was skipped for a reason other than exists', async () => {
        applyCopy.mockResolvedValue(
            applied([{ kind: 'units', name: 'X', reason: 'kind-unsupported' }])
        );

        expect((await run()).targets[0].status).toBe('partial');
    });

    it('stays ok when everything skipped already exists', async () => {
        applyCopy.mockResolvedValue(
            applied([{ kind: 'units', name: 'X', reason: 'exists' }])
        );

        expect((await run()).targets[0].status).toBe('ok');
    });

    it('reports the message key of a bundle error', async () => {
        applyCopy.mockRejectedValueOnce(
            new BundleInvalidError('errors.bundleForeignContent')
        );

        expect((await run()).targets[0]).toMatchObject({
            status: 'failed',
            error: 'errors.bundleForeignContent',
        });
    });

    it('copies maps without building a content plan', async () => {
        copyMaps.mockResolvedValue({
            created: [{ id: 'm', name: 'Cave' }],
            skipped: [{ name: 'Keep', reason: 'limit' }],
        });

        const { targets } = await copyContent({
            actor,
            items: [{ kind: 'maps', ids: ['x'] }],
            targets: { all: true },
        });

        expect(exportCampaign).not.toHaveBeenCalled();
        expect(buildCopyPlan).not.toHaveBeenCalled();
        expect(targets[0]).toMatchObject({
            status: 'partial',
            created: [{ kind: 'maps', id: 'm', name: 'Cave' }],
            skipped: [{ kind: 'maps', name: 'Keep', reason: 'limit' }],
        });
    });

    it('merges map results into the content report', async () => {
        copyMaps.mockResolvedValue({ created: [], skipped: [] });

        const { targets } = await copyContent({
            actor,
            items: [
                { kind: 'units', ids: ['x'] },
                { kind: 'maps', ids: ['m'] },
            ],
            targets: { all: true },
        });

        expect(targets[0].created).toHaveLength(1);
        expect(copyMaps).toHaveBeenCalledTimes(2);
    });

    it('a copyMaps crash keeps content created and marks only that target partial', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        copyMaps
            .mockRejectedValueOnce(new Error('boom'))
            .mockResolvedValueOnce({ created: [], skipped: [] });

        const { targets } = await copyContent({
            actor,
            items: [
                { kind: 'units', ids: ['x'] },
                { kind: 'maps', ids: ['m'] },
            ],
            targets: { all: true },
        });

        expect(targets[0]).toMatchObject({ status: 'partial' });
        expect(targets[0].error).toBeTruthy();
        expect(targets[0].created).toHaveLength(1);
        expect(targets[1]).toMatchObject({ status: 'ok' });
    });

    it('rejects a non-DM actor', async () => {
        await expect(
            copyContent({
                actor: { ...(actor as object), isDM: false } as never,
                items: [],
                targets: { all: true },
            })
        ).rejects.toMatchObject({ status: 403 });
    });
});

describe('copyRequestSchema', () => {
    it('rejects empty items', () => {
        expect(
            copyRequestSchema.safeParse({ items: [], targets: { all: true } })
                .success
        ).toBe(false);
    });
});
