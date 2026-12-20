import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { cleanupAssistantData } from '@/lib/server/assistant/cleanup';
import { cleanupBattleSnapshots } from '@/lib/server/battles/cleanup';
import { cleanupStaleDemoCopies } from '@/lib/server/demo';
import { sweepOrphanFeedbackImages } from '@/lib/server/feedback/sweep';
import { cleanupReadNotifications } from '@/lib/server/notifications/cleanup';
import { rollupAndPrune } from '@/lib/server/ops/rollup';
import { endIdleSessions } from '@/lib/server/sessions/service';
import { sweepAllOrphanSpellProfileFiles } from '@/lib/server/spells/profile-file-sweep';
import { sweepAllOrphanUnitProfileFiles } from '@/lib/server/units/profile-file-sweep';
import { sweepAllOrphanLocationFiles } from '@/lib/server/world/location-file-sweep';
import { sweepAllOrphanTerrainFiles } from '@/lib/server/world/terrain-file-sweep';
import { errorResponse } from '@/lib/utils/api/api-response';
import { bearerToken } from '@/lib/utils/api/bearer';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { safeEqual } from '@/lib/utils/api/safe-equal';
import { logger } from '@/lib/utils/common/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;

    if (!secret) return errorResponse(API_ERRORS.CRON_NOT_CONFIGURED, 503);

    if (!safeEqual(bearerToken(request) ?? '', secret)) {
        return errorResponse(API_ERRORS.UNAUTHORIZED, 401);
    }

    try {
        const result = await cleanupAssistantData();

        const notifications = await cleanupReadNotifications();

        const battleSnapshots = await cleanupBattleSnapshots();

        const demoCopies = await cleanupStaleDemoCopies();

        const locationFiles = await sweepAllOrphanLocationFiles().catch(
            (err) => {
                logger.warn('[world] location sweep failed', {}, err);

                return { locationFilesDeleted: 0 };
            }
        );

        const terrainFiles = await sweepAllOrphanTerrainFiles().catch((err) => {
            logger.warn('[world] terrain sweep failed', {}, err);

            return { terrainFilesDeleted: 0 };
        });

        const unitProfileFiles = await sweepAllOrphanUnitProfileFiles().catch(
            (err) => {
                logger.warn('[units] profile file sweep failed', {}, err);

                return { unitProfileFilesDeleted: 0 };
            }
        );

        const spellProfileFiles = await sweepAllOrphanSpellProfileFiles().catch(
            (err) => {
                logger.warn('[spells] profile file sweep failed', {}, err);

                return { spellProfileFilesDeleted: 0 };
            }
        );

        const feedbackImages = await sweepOrphanFeedbackImages().catch(
            (err) => {
                logger.warn('[feedback] image sweep failed', {}, err);

                return { feedbackImagesDeleted: 0 };
            }
        );

        const idleSessionsEnded = await endIdleSessions().catch((err) => {
            logger.warn('[sessions] idle sweep failed', {}, err);

            return 0;
        });

        await rollupAndPrune(new Date(), { lookbackHours: 47 }).catch((err) =>
            logger.warn('[ops] rollup safety net failed', {}, err)
        );

        return NextResponse.json({
            ok: true,
            ...result,
            ...notifications,
            battleSnapshotsDeleted: battleSnapshots.snapshots,
            demoCopiesDeleted: demoCopies.deleted,
            ...locationFiles,
            ...terrainFiles,
            ...unitProfileFiles,
            ...spellProfileFiles,
            ...feedbackImages,
            idleSessionsEnded,
        });
    } catch (error) {
        return handleApiError(error, { action: 'assistant cleanup' });
    }
}
