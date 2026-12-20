import { beforeEach, describe, expect, it, vi } from 'vitest';

const cleanup = vi.hoisted(() => vi.fn());

const cleanupNotifications = vi.hoisted(() => vi.fn());

const cleanupSnapshots = vi.hoisted(() => vi.fn());

const cleanupDemoCopies = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/assistant/cleanup', () => ({
    cleanupAssistantData: cleanup,
}));
vi.mock('@/lib/server/notifications/cleanup', () => ({
    cleanupReadNotifications: cleanupNotifications,
}));
vi.mock('@/lib/server/battles/cleanup', () => ({
    cleanupBattleSnapshots: cleanupSnapshots,
}));
vi.mock('@/lib/server/spells/profile-file-sweep', () => ({
    sweepAllOrphanSpellProfileFiles: vi
        .fn()
        .mockResolvedValue({ spellProfileFilesDeleted: 3 }),
}));
vi.mock('@/lib/server/units/profile-file-sweep', () => ({
    sweepAllOrphanUnitProfileFiles: vi
        .fn()
        .mockResolvedValue({ unitProfileFilesDeleted: 4 }),
}));
vi.mock('@/lib/server/world/terrain-file-sweep', () => ({
    sweepAllOrphanTerrainFiles: vi.fn().mockResolvedValue({ terrainFilesDeleted: 2 }),
}));
vi.mock('@/lib/server/world/location-file-sweep', () => ({
    sweepAllOrphanLocationFiles: vi
        .fn()
        .mockResolvedValue({ locationFilesDeleted: 7 }),
}));
vi.mock('@/lib/server/ops/rollup', () => ({
    rollupAndPrune: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/server/feedback/sweep', () => ({
    sweepOrphanFeedbackImages: vi
        .fn()
        .mockResolvedValue({ feedbackImagesDeleted: 8 }),
}));
vi.mock('@/lib/server/sessions/service', () => ({
    endIdleSessions: vi.fn().mockResolvedValue(2),
}));
vi.mock('@/lib/server/demo', () => ({
    cleanupStaleDemoCopies: cleanupDemoCopies,
}));

import { GET } from '@/app/api/cron/assistant-cleanup/route';

describe('assistant cleanup cron route', () => {
    beforeEach(() => {
        vi.stubEnv('CRON_SECRET', 'cron-test-secret');
        cleanup
            .mockReset()
            .mockResolvedValue({ expired: 2, redacted: 3, receiptsDeleted: 1 });
        cleanupNotifications
            .mockReset()
            .mockResolvedValue({ notificationsDeleted: 5 });
        cleanupSnapshots.mockReset().mockResolvedValue({ snapshots: 4 });
        cleanupDemoCopies.mockReset().mockResolvedValue({ deleted: 6 });
    });

    it('runs cleanup only for an authorized scheduled request and reports counts', async () => {
        const response = await GET(
            new Request('https://example.test/api/cron/assistant-cleanup', {
                headers: { authorization: 'Bearer cron-test-secret' },
            })
        );

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            ok: true,
            expired: 2,
            redacted: 3,
            receiptsDeleted: 1,
            notificationsDeleted: 5,
            battleSnapshotsDeleted: 4,
            demoCopiesDeleted: 6,
            locationFilesDeleted: 7,
            terrainFilesDeleted: 2,
            unitProfileFilesDeleted: 4,
            spellProfileFilesDeleted: 3,
            feedbackImagesDeleted: 8,
            idleSessionsEnded: 2,
        });
        expect(cleanup).toHaveBeenCalledOnce();
    });

    it('rejects unauthorized requests without running cleanup', async () => {
        const response = await GET(
            new Request('https://example.test/api/cron/assistant-cleanup', {
                headers: { authorization: 'Bearer wrong-secret' },
            })
        );

        expect(response.status).toBe(401);
        expect(cleanup).not.toHaveBeenCalled();
    });

    it('fails closed when the cron secret is not configured', async () => {
        vi.stubEnv('CRON_SECRET', '');

        const response = await GET(
            new Request('https://example.test/api/cron/assistant-cleanup', {
                headers: { authorization: 'Bearer cron-test-secret' },
            })
        );

        expect(response.status).toBe(503);
        expect(cleanup).not.toHaveBeenCalled();
    });

    it('reports cleanup failures as server errors', async () => {
        cleanup.mockRejectedValueOnce(new Error('database failure'));

        const response = await GET(
            new Request('https://example.test/api/cron/assistant-cleanup', {
                headers: { authorization: 'Bearer cron-test-secret' },
            })
        );

        expect(response.status).toBe(500);
        expect(await response.json()).toHaveProperty('error');
    });

    it('reports notification cleanup failures as server errors', async () => {
        cleanupNotifications.mockRejectedValueOnce(
            new Error('database failure')
        );

        const response = await GET(
            new Request('https://example.test/api/cron/assistant-cleanup', {
                headers: { authorization: 'Bearer cron-test-secret' },
            })
        );

        expect(response.status).toBe(500);
    });
});
