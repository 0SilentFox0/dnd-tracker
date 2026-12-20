import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
    cleanupAssistantData,
    cleanupReadNotifications,
    cleanupBattleSnapshots,
    rollupAndPrune,
    endIdleSessions,
} = vi.hoisted(() => ({
    endIdleSessions: vi.fn(),
    cleanupAssistantData: vi.fn(),
    cleanupReadNotifications: vi.fn(),
    cleanupBattleSnapshots: vi.fn(),
    rollupAndPrune: vi.fn(),
}));

vi.mock('@/lib/server/assistant/cleanup', () => ({ cleanupAssistantData }));
vi.mock('@/lib/server/notifications/cleanup', () => ({
    cleanupReadNotifications,
}));
vi.mock('@/lib/server/battles/cleanup', () => ({ cleanupBattleSnapshots }));
vi.mock('@/lib/server/ops/rollup', () => ({ rollupAndPrune }));
vi.mock('@/lib/server/sessions/service', () => ({ endIdleSessions }));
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
        .mockResolvedValue({ locationFilesDeleted: 6 }),
}));
vi.mock('@/lib/server/feedback/sweep', () => ({
    sweepOrphanFeedbackImages: vi
        .fn()
        .mockResolvedValue({ feedbackImagesDeleted: 2 }),
}));
vi.mock('@/lib/server/demo', () => ({
    cleanupStaleDemoCopies: vi.fn().mockResolvedValue({ deleted: 5 }),
}));

import { GET } from '../route';

import { API_ERRORS } from '@/lib/constants/api-errors';

const call = (token?: string) =>
    GET(
        new Request('http://localhost/api/cron/assistant-cleanup', {
            headers: token ? { authorization: `Bearer ${token}` } : {},
        })
    );

describe('GET /api/cron/assistant-cleanup', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv('CRON_SECRET', 's3cret');
        cleanupAssistantData.mockResolvedValue({ assistant: 1 });
        cleanupReadNotifications.mockResolvedValue({ notifications: 2 });
        cleanupBattleSnapshots.mockResolvedValue({ snapshots: 4 });
        rollupAndPrune.mockResolvedValue(undefined);
        endIdleSessions.mockResolvedValue(2);
    });

    it('returns an error key when the secret is not configured', async () => {
        vi.stubEnv('CRON_SECRET', '');

        const res = await call();

        expect(res.status).toBe(503);
        expect((await res.json()).error).toBe(API_ERRORS.CRON_NOT_CONFIGURED);
    });

    it('rejects a wrong token with the unauthorized key', async () => {
        const res = await call('nope');

        expect(res.status).toBe(401);
        expect((await res.json()).error).toBe(API_ERRORS.UNAUTHORIZED);
    });

    it('runs both cleanups', async () => {
        const res = await call('s3cret');

        expect(await res.json()).toEqual({
            ok: true,
            assistant: 1,
            notifications: 2,
            battleSnapshotsDeleted: 4,
            demoCopiesDeleted: 5,
            locationFilesDeleted: 6,
            terrainFilesDeleted: 2,
            unitProfileFilesDeleted: 4,
            spellProfileFilesDeleted: 3,
            feedbackImagesDeleted: 2,
            idleSessionsEnded: 2,
        });
        expect(endIdleSessions).toHaveBeenCalledOnce();
        expect(rollupAndPrune).toHaveBeenCalledWith(expect.any(Date), {
            lookbackHours: 47,
        });
    });

    it('still succeeds when the ops rollup safety net fails', async () => {
        rollupAndPrune.mockRejectedValue(new Error('rollup down'));

        const res = await call('s3cret');

        expect(res.status).toBe(200);
        expect((await res.json()).ok).toBe(true);
    });

    it('still succeeds when the idle session sweep fails', async () => {
        endIdleSessions.mockRejectedValue(new Error('boom'));

        const res = await call('s3cret');

        expect(res.status).toBe(200);
        expect((await res.json()).idleSessionsEnded).toBe(0);
    });

    it('maps a failure to the generic internal error', async () => {
        cleanupAssistantData.mockRejectedValue(new Error('db down'));

        const res = await call('s3cret');

        expect(res.status).toBe(500);
        expect((await res.json()).error).toBe(API_ERRORS.INTERNAL);
    });
});
