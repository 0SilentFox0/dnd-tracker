import { NextResponse } from 'next/server';

import { markMyNotificationsReadSchema } from '@/lib/schemas/notifications';
import { markRead } from '@/lib/server/notifications/store';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function POST(req: Request) {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        const body = await parseBody(markMyNotificationsReadSchema, req);

        if (body instanceof NextResponse) return body;

        const count = await markRead(auth.userId, {
            ids: body.all ? undefined : body.ids,
        });

        return NextResponse.json({ count });
    } catch (error) {
        return handleApiError(error, { action: 'mark my notifications read' });
    }
}
