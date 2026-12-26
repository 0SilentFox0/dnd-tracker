import { NextResponse } from 'next/server';

import { avatarTicketSchema } from '@/lib/schemas/account/profile';
import { createUserAvatarTicket } from '@/lib/server/users/avatar';
import { withUser } from '@/lib/utils/api/access/with-user';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/request/upload-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function POST(req: Request) {
    return withUser('create avatar ticket', async (userId) => {
        const blocked = await limitUploadTicket(userId, 'user-avatar-upload');

        if (blocked) return blocked;

        const body = await parseBody(avatarTicketSchema, req);

        if (body instanceof NextResponse) return body;

        const ticket = await createUserAvatarTicket(userId, body.contentType);

        if (!ticket.ok) return errorResponse(ticket.message, 500);

        return NextResponse.json(ticket.value, {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
