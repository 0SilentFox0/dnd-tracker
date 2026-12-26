import { NextResponse } from 'next/server';
import type { z } from 'zod';

import {
    reorderTracksSchema,
    trackUploadRequestSchema,
} from '@/lib/schemas/music';
import { assertTrackRoom } from '@/lib/server/audio/track-store';
import { runContentOperation } from '@/lib/server/content/operation-service';
import { createTrackUploadTicket } from '@/lib/supabase/battle-music-storage';
import type { Actor } from '@/lib/utils/api/actor';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/upload-limit';
import { validateTrackFile } from '@/lib/utils/audio/track-file';

export async function issueUploadTicketHandler(
    req: Request,
    campaignId: string
) {
    return withDM(campaignId, 'issue track upload', async (access) => {
        const body = await parseBody(trackUploadRequestSchema, req);

        if (body instanceof NextResponse) return body;

        const file = validateTrackFile({
            name: body.name,
            type: body.contentType,
            size: body.size,
        });

        if (!file.ok) return errorResponse(file.message, 400);

        const blocked = await limitUploadTicket(access.userId, 'track-upload');

        if (blocked) return blocked;

        await assertTrackRoom(campaignId);

        const ticket = await createTrackUploadTicket(campaignId, file.value);

        return ticket.ok
            ? NextResponse.json(ticket.value)
            : errorResponse(ticket.message, 500);
    });
}

export async function reorderTracks({
    actor,
    body,
}: {
    actor: Actor;
    body: z.infer<typeof reorderTracksSchema>;
}) {
    try {
        return NextResponse.json(
            await runContentOperation('tracks.reorder', actor, { body })
        );
    } catch (error) {
        return handleApiError(error, { action: 'reorder tracks' });
    }
}
