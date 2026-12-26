import { NextResponse } from 'next/server';

import { SHOW_EPHEMERAL_EVENT } from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import { showEphemeralSchema } from '@/lib/schemas/campaign/show-layers';
import { requireDMForRelay } from '@/lib/server/show/ephemeral-access';
import { ephemeralChannels } from '@/lib/server/show/ephemeral-channels';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export async function relayShowEphemeral(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    try {
        const access = await requireDMForRelay(campaignId);

        if (access instanceof NextResponse) return access;

        const rate = await checkRateLimit({
            userId: access.userId,
            scope: 'showEphemeral',
            battleId: campaignId,
            ...BATTLE_RATE_LIMITS.showEphemeral,
        });

        if (!rate.allowed) return rateLimitResponse(rate);

        const body = await parseBody(showEphemeralSchema, req);

        if (body instanceof NextResponse) return body;

        const channels = await ephemeralChannels(campaignId, body.slideId);

        await Promise.all(
            channels.map((channel) =>
                safePusherTrigger(
                    pusherServer,
                    channel,
                    SHOW_EPHEMERAL_EVENT,
                    body,
                    { action: 'show ephemeral' }
                )
            )
        );

        return NextResponse.json({ ok: true });
    } catch (error) {
        return handleApiError(error, { action: 'show ephemeral' });
    }
}
