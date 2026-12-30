import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
    lore: vi.fn(),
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
vi.mock('@/lib/server/world/location/file-sweep', () => ({
    sweepAllOrphanLocationFiles: m.locations,
}));
vi.mock('@/lib/server/world/location/terrain-file-sweep', () => ({
    sweepAllOrphanTerrainFiles: m.terrain,
}));
vi.mock('@/lib/server/units/profile-file-sweep', () => ({
    sweepAllOrphanUnitProfileFiles: m.units,
}));
vi.mock('@/lib/server/spells/profile-file-sweep', () => ({
    sweepAllOrphanSpellProfileFiles: m.spells,
}));
vi.mock('@/lib/server/campaigns/lore/file-sweep', () => ({
    sweepAllOrphanLoreFiles: m.lore,
}));
vi.mock('@/lib/server/feedback/sweep', () => ({
    sweepOrphanFeedbackImages: m.feedback,
}));
vi.mock('@/lib/server/uploads/orphan-sweep', () => ({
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
    afterEach(() => {
        vi.useRealTimers();
    });

    beforeEach(() => {
        errors.mockReset().mockImplementation(() => {});
        vi.stubEnv('CRON_SECRET', 's3cret');
        vi.stubEnv('VERCEL_ENV', 'production');
        vi.spyOn(console, 'warn').mockImplementation(() => {});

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
        expect(body.steps.uploads.status).toBe('ok');
        expect(m.rollup).toHaveBeenCalledWith(expect.any(Date), {
            lookbackHours: 47,
        });
    });

    it.each(['', 'preview', 'development'])(
        'looks for orphaned files only in production, not in %j',
        async (env) => {
            vi.stubEnv('VERCEL_ENV', env);

            const res = await call('s3cret');

            expect(res.status).toBe(200);
            for (const sweep of [
                m.locations,
                m.terrain,
                m.units,
                m.spells,
                m.lore,
                m.feedback,
                m.uploads,
            ])
                expect(sweep).not.toHaveBeenCalled();
            expect(m.assistant).toHaveBeenCalledOnce();
            expect(m.demo).toHaveBeenCalledOnce();
        }
    );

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

    it.each(['demo', 'locations', 'terrain', 'units', 'spells', 'lore', 'feedback'] as const)(
        'the %s step gets the signal that stops it',
        async (name) => {
            await call('s3cret');

            expect(m[name].mock.calls[0]).toContainEqual(expect.any(AbortSignal));
        }
    );

    it('the uploads step gets the signal that stops it', async () => {
        await call('s3cret');

        expect(m.uploads).toHaveBeenCalledWith({
            signal: expect.any(AbortSignal),
        });
    });

    it('answers within its time limit even when every step hangs', async () => {
        vi.useFakeTimers();

        for (const step of Object.values(m))
            step.mockReturnValue(new Promise(() => {}));

        const startedAt = Date.now();

        const answered = call('s3cret').then(async (res) => ({
            status: res.status,
            body: await res.json(),
            tookMs: Date.now() - startedAt,
        }));

        await vi.advanceTimersByTimeAsync(maxDuration * 1000);

        const { status, body, tookMs } = await answered;

        expect(status).toBe(500);
        expect(body.steps['assistant-data'].status).toBe('failed');
        expect(body.steps.uploads.status).toBe('skipped');
        expect(tookMs).toBeLessThan((maxDuration - 5) * 1000);
    });

    it('a step that starts at the end of the budget still fits the time limit', async () => {
        vi.useFakeTimers();

        const wait = (ms: number) =>
            new Promise((resolve) => setTimeout(() => resolve({ deleted: 0 }), ms));

        for (const step of Object.values(m))
            step.mockImplementation(() => wait(19_900));
        m.uploads.mockReturnValue(new Promise(() => {}));

        const startedAt = Date.now();

        const answered = call('s3cret').then(async (res) => ({
            body: await res.json(),
            tookMs: Date.now() - startedAt,
        }));

        await vi.advanceTimersByTimeAsync(maxDuration * 1000);

        const { body, tookMs } = await answered;

        expect(body.steps.uploads).toEqual({ status: 'failed' });
        expect(tookMs).toBeLessThan((maxDuration - 5) * 1000);
    });
});
