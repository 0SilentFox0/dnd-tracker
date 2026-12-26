import { NextResponse } from 'next/server';

import { markNotificationsReadSchema } from '@/lib/schemas/account/notifications';
import { listUnread, markRead } from '@/lib/server/notifications/store';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import type { PlayerNotification } from '@/types/platform/notifications';

export async function listNotificationsHandler(
    campaignId: string
): Promise<NextResponse> {
    return withAccess(campaignId, 'list notifications', async (access) => {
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
    });
}

export async function markNotificationsReadHandler(
    req: Request,
    campaignId: string
): Promise<NextResponse> {
    return withAccess(campaignId, 'mark notifications read', async (access) => {
        const body = await parseBody(markNotificationsReadSchema, req);

        if (body instanceof NextResponse) return body;

        const count = await markRead(access.userId, { campaignId, ...body });

        return NextResponse.json({ count });
    });
}
