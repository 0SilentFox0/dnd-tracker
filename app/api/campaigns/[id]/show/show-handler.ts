import { after, NextResponse } from 'next/server';

import { showRouteCommandSchema } from '@/lib/schemas/campaign/show';
import { applyAndWriteShowCommand } from '@/lib/server/show/command-service';
import { publishShow, readShowState } from '@/lib/server/show/show-store';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { isLiveCommand, liveDeltaOf } from '@/lib/utils/show/layers/live';
import { toClientShow } from '@/lib/utils/show/player-view';
import type { ShowResponse } from '@/types/media/show';

export async function commandShow(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    return withDM(campaignId, 'show command', async (access) => {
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
    });
}
