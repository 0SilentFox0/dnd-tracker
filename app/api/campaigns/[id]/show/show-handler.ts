import { after, NextResponse } from 'next/server';

import { showRouteCommandSchema } from '@/lib/schemas/show';
import { applyAndWriteShowCommand } from '@/lib/server/show/command-service';
import { publishShow, readShowState } from '@/lib/server/show/show-store';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/rate-limit';
import { isLiveCommand, liveDeltaOf } from '@/lib/utils/show/layers/live';
import { toClientShow } from '@/lib/utils/show/player-view';
import type { ShowResponse } from '@/types/show';

export async function commandShow(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const cmd = await parseBody(showRouteCommandSchema, req);

        if (cmd instanceof NextResponse) return cmd;

        const live = isLiveCommand(cmd);

        const [rate, prev] = await Promise.all([
            checkRateLimit({
                userId: access.userId,
                scope: live ? 'showLive' : 'show',
                battleId: campaignId,
                ...BATTLE_RATE_LIMITS[live ? 'showLive' : 'show'],
            }),
            readShowState(campaignId),
        ]);

        if (!rate.allowed) return rateLimitResponse(rate);

        const next = await applyAndWriteShowCommand(campaignId, prev, cmd);

        if (next === prev)
            return NextResponse.json({
                show: prev && toClientShow(prev),
            } satisfies ShowResponse);

        after(() =>
            publishShow(
                campaignId,
                next,
                live && prev
                    ? {
                          delta: {
                              baseSeq: prev.seq,
                              delta: liveDeltaOf(cmd, next),
                          },
                      }
                    : {}
            )
        );

        return NextResponse.json({
            show: toClientShow(next),
        } satisfies ShowResponse);
    } catch (error) {
        return handleApiError(error, { action: 'show command' });
    }
}
