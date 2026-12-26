import { NextResponse } from 'next/server';

import { markMyNotificationsReadSchema } from '@/lib/schemas/notifications';
import { markRead } from '@/lib/server/notifications/store';
import { withBody } from '@/lib/utils/api/with-user';

export function POST(req: Request) {
    return withBody(
        'mark my notifications read',
        req,
        markMyNotificationsReadSchema,
        async (userId, body) => {
            const count = await markRead(userId, {
                ids: body.all ? undefined : body.ids,
            });

            return NextResponse.json({ count });
        }
    );
}
