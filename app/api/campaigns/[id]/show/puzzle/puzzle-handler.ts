import { after, NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { puzzleCommandSchema } from '@/lib/schemas/campaign/puzzle';
import {
    publishShow,
    readShowState,
    writeShowState,
} from '@/lib/server/show/show-store';
import { showForViewer } from '@/lib/server/show/viewer-show';
import { readUserDisplayName } from '@/lib/server/users/db-user';
import { activePlayerHeroes } from '@/lib/server/world/travel/store';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { applyPuzzleCommand } from '@/lib/utils/puzzle/puzzle-command';
import { sees } from '@/lib/utils/show/player-view';
import type { ShowResponse, ShowState } from '@/types/media/show';

const ATTEMPTS = 3;

async function outsideAudience(
    campaignId: string,
    access: { userId: string; isDM: boolean },
    show: ShowState | null
): Promise<boolean> {
    if (access.isDM || !show?.slide?.audience) return false;

    const heroes = await activePlayerHeroes(campaignId, {
        controlledBy: access.userId,
    });

    return !sees(
        show.slide,
        heroes.map((h) => h.id)
    );
}

async function displayName(userId: string): Promise<string> {
    return (
        (await readUserDisplayName(userId)) ??
        (await getTranslator(await getRequestLocale(), 'show'))('puzzle.player')
    );
}

export async function commandPuzzle(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    return withAccess(campaignId, 'puzzle command', async (access) => {
        const rate = await checkRateLimit({
            userId: access.userId,
            scope: 'puzzle',
            battleId: campaignId,
            ...BATTLE_RATE_LIMITS.puzzle,
        });

        if (!rate.allowed) return rateLimitResponse(rate);

        const cmd = await parseBody(puzzleCommandSchema, req);

        if (cmd instanceof NextResponse) return cmd;

        const user = {
            id: access.userId,
            name:
                cmd.action === 'puzzleGrab'
                    ? await displayName(access.userId)
                    : '',
            isDM: access.isDM,
        };

        for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
            const prev = await readShowState(campaignId);

            if (await outsideAudience(campaignId, access, prev))
                return errorResponse(API_ERRORS.PUZZLE_NOT_ACTIVE, 422);

            const result = applyPuzzleCommand(prev, cmd, {
                now: Date.now(),
                user,
            });

            if (!result.ok)
                return errorResponse(
                    result.message,
                    result.message === API_ERRORS.FORBIDDEN ? 403 : 422
                );

            const next = result.value;

            if (await writeShowState(campaignId, prev, next)) {
                after(() => publishShow(campaignId, next));

                return NextResponse.json({
                    show: await showForViewer(campaignId, access, next),
                } satisfies ShowResponse);
            }
        }

        return errorResponse(API_ERRORS.SHOW_CONFLICT, 409);
    });
}
