import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    assistant: vi.fn(),
    notifications: vi.fn(),
    snapshots: vi.fn(),
    demo: vi.fn(),
    sessions: vi.fn(),
    rollup: vi.fn(),
    locations: vi.fn(),
    terrain: vi.fn(),
    units: vi.fn(),
    spells: vi.fn(),
    feedback: vi.fn(),
    uploads: vi.fn(),
}));

vi.mock('@/lib/ops/metrics', () => ({ incr: vi.fn(), flushMetrics: vi.fn() }));
vi.mock('@/lib/server/assistant/cleanup', () => ({
    cleanupAssistantData: m.assistant,
}));
vi.mock('@/lib/server/notifications/cleanup', () => ({
    cleanupReadNotifications: m.notifications,
}));
vi.mock('@/lib/server/battles/cleanup', () => ({
    cleanupBattleSnapshots: m.snapshots,
}));
vi.mock('@/lib/server/demo', () => ({ cleanupStaleDemoCopies: m.demo }));
vi.mock('@/lib/server/sessions/service', () => ({
    endIdleSessions: m.sessions,
}));
vi.mock('@/lib/server/ops/rollup', () => ({ rollupAndPrune: m.rollup }));
vi.mock('@/lib/server/world/location-file-sweep', () => ({
    sweepAllOrphanLocationFiles: m.locations,
}));
vi.mock('@/lib/server/world/terrain-file-sweep', () => ({
    sweepAllOrphanTerrainFiles: m.terrain,
}));
vi.mock('@/lib/server/units/profile-file-sweep', () => ({
    sweepAllOrphanUnitProfileFiles: m.units,
}));
vi.mock('@/lib/server/spells/profile-file-sweep', () => ({
    sweepAllOrphanSpellProfileFiles: m.spells,
}));
vi.mock('@/lib/server/feedback/sweep', () => ({
    sweepOrphanFeedbackImages: m.feedback,
}));
vi.mock('@/lib/server/uploads/orphan-sweep', () => ({
    SWEPT_BUCKETS: ['battle-music'],
    sweepOrphanUploads: m.uploads,
}));

import { GET, maxDuration } from '../route';

import { API_ERRORS } from '@/lib/constants/api-errors';

const call = (token?: string) =>
    GET(
        new Request('http://localhost/api/cron/assistant-cleanup', {
            headers: token ? { authorization: `Bearer ${token}` } : {},
        })
    );

const errors = vi.spyOn(console, 'error');

describe('GET /api/cron/assistant-cleanup', () => {
    beforeEach(() => {
        errors.mockReset().mockImplementation(() => {});
        vi.stubEnv('CRON_SECRET', 's3cret');

        for (const step of Object.values(m))
            step.mockReset().mockResolvedValue({ deleted: 1, failed: 0 });
        m.rollup.mockResolvedValue(undefined);
    });

    it('fails closed when the secret is not configured', async () => {
        vi.stubEnv('CRON_SECRET', '');

        const res = await call('s3cret');

        expect(res.status).toBe(503);
        expect((await res.json()).error).toBe(API_ERRORS.CRON_NOT_CONFIGURED);
        expect(m.assistant).not.toHaveBeenCalled();
    });

    it('rejects a wrong token without running anything', async () => {
        const res = await call('nope');

        expect(res.status).toBe(401);
        expect((await res.json()).error).toBe(API_ERRORS.UNAUTHORIZED);
        expect(m.assistant).not.toHaveBeenCalled();
    });

    it('runs every step and reports each one', async () => {
        const res = await call('s3cret');

        const body = await res.json();

        expect(res.status).toBe(200);
        expect(body.ok).toBe(true);
        expect(Object.keys(body.steps)).toHaveLength(Object.keys(m).length);
        expect(body.steps['location-files']).toEqual({
            status: 'ok',
            result: { deleted: 1, failed: 0 },
        });
        expect(body.steps['uploads-battle-music'].status).toBe('ok');
        expect(m.uploads).toHaveBeenCalledWith('battle-music');
        expect(m.rollup).toHaveBeenCalledWith(expect.any(Date), {
            lookbackHours: 47,
        });
    });

    it.each(Object.keys(m) as (keyof typeof m)[])(
        'a failing %s step answers 500 and stops nothing else',
        async (name) => {
            m[name].mockRejectedValue(new Error('db down'));

            const res = await call('s3cret');

            const body = await res.json();

            expect(res.status).toBe(500);
            expect(body.ok).toBe(false);
            expect(
                Object.values(body.steps).filter(
                    (s) => (s as { status: string }).status === 'failed'
                )
            ).toHaveLength(1);
            for (const step of Object.values(m))
                expect(step).toHaveBeenCalledOnce();
            expect(JSON.stringify(body)).not.toContain('db down');
        }
    );

    it('has a time limit of its own', () => {
        expect(maxDuration).toBe(300);
    });
});
