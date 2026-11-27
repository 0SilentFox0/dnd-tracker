import { NextResponse } from 'next/server';

import { markNotificationsReadSchema } from '@/lib/schemas/notifications';
import { listUnread, markRead } from '@/lib/server/notifications/store';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import type { PlayerNotification } from '@/types/notifications';

export async function listNotificationsHandler(
    campaignId: string
): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(campaignId);

        if (access instanceof NextResponse) return access;

        const rows = await listUnread(access.userId, campaignId);

        const body: PlayerNotification[] = rows.map(
            ({ id, type, refId, href, createdAt }) => ({
                id,
                type,
                refId,
                href,
                createdAt,
            })
        );

        return NextResponse.json(body);
    } catch (error) {
        return handleApiError(error, { action: 'list notifications' });
    }
}

export async function markNotificationsReadHandler(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(campaignId);

        if (access instanceof NextResponse) return access;

        const body = await parseBody(markNotificationsReadSchema, req);

        if (body instanceof NextResponse) return body;

        const count = await markRead(access.userId, { campaignId, ...body });

        return NextResponse.json({ count });
    } catch (error) {
        return handleApiError(error, { action: 'mark notifications read' });
    }
}
