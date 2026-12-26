import { NextResponse } from 'next/server';

import { gameClockStepSchema } from '@/lib/schemas/campaign/game-clock';
import {
    readGameClock,
    tickGameClock,
} from '@/lib/server/campaigns/game-clock';
import { withAccess, withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export function getClockHandler(campaignId: string) {
    return withAccess(campaignId, 'game clock read', async () =>
        NextResponse.json({ gameMinutes: await readGameClock(campaignId) })
    );
}

export function advanceClockHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'game clock advance', async (access) => {
        const body = await parseBody(gameClockStepSchema, req);

        if (body instanceof NextResponse) return body;

        return NextResponse.json({
            gameMinutes: await tickGameClock(
                campaignId,
                body.minutes,
                access.campaign.rules
            ),
        });
    });
}
