import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { cleanupAssistantData } from '@/lib/server/assistant/cleanup';
import { cleanupBattleSnapshots } from '@/lib/server/battles/cleanup';
import { type CronStep, runCronSteps } from '@/lib/server/cron/run-steps';
import { cleanupStaleDemoCopies } from '@/lib/server/demo';
import { sweepOrphanFeedbackImages } from '@/lib/server/feedback/sweep';
import { cleanupReadNotifications } from '@/lib/server/notifications/cleanup';
import { rollupAndPrune } from '@/lib/server/ops/rollup';
import { endIdleSessions } from '@/lib/server/sessions/service';
import { sweepAllOrphanSpellProfileFiles } from '@/lib/server/spells/profile-file-sweep';
import { sweepAllOrphanUnitProfileFiles } from '@/lib/server/units/profile-file-sweep';
import {
    sweepOrphanUploads,
    SWEPT_BUCKETS,
} from '@/lib/server/uploads/orphan-sweep';
import { sweepAllOrphanLocationFiles } from '@/lib/server/world/location-file-sweep';
import { sweepAllOrphanTerrainFiles } from '@/lib/server/world/terrain-file-sweep';
import { errorResponse } from '@/lib/utils/api/api-response';
import { bearerToken } from '@/lib/utils/api/bearer';
import { safeEqual } from '@/lib/utils/api/safe-equal';

export const dynamic = 'force-dynamic';

export const maxDuration = 300;

// leaves a minute for the step that is running when the budget ends
const STEP_BUDGET_MS = 240_000;

const STEPS: CronStep[] = [
    { name: 'assistant-data', run: () => cleanupAssistantData() },
    { name: 'read-notifications', run: () => cleanupReadNotifications() },
    { name: 'battle-snapshots', run: () => cleanupBattleSnapshots() },
    { name: 'demo-copies', run: () => cleanupStaleDemoCopies() },
    { name: 'idle-sessions', run: () => endIdleSessions() },
    {
        name: 'ops-rollup',
        run: () => rollupAndPrune(new Date(), { lookbackHours: 47 }),
    },
    { name: 'location-files', run: () => sweepAllOrphanLocationFiles() },
    { name: 'terrain-files', run: () => sweepAllOrphanTerrainFiles() },
    { name: 'unit-profile-files', run: () => sweepAllOrphanUnitProfileFiles() },
    {
        name: 'spell-profile-files',
        run: () => sweepAllOrphanSpellProfileFiles(),
    },
    { name: 'feedback-images', run: () => sweepOrphanFeedbackImages() },
    ...SWEPT_BUCKETS.map((bucket) => ({
        name: `uploads-${bucket}`,
        run: () => sweepOrphanUploads(bucket),
    })),
];

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;

    if (!secret) return errorResponse(API_ERRORS.CRON_NOT_CONFIGURED, 503);

    if (!safeEqual(bearerToken(request) ?? '', secret))
        return errorResponse(API_ERRORS.UNAUTHORIZED, 401);

    const report = await runCronSteps(STEPS, { budgetMs: STEP_BUDGET_MS });

    return NextResponse.json(report, { status: report.ok ? 200 : 500 });
}
