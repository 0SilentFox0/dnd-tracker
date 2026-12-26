import { NextResponse } from 'next/server';

import { diceImageTicketSchema } from '@/lib/schemas/account/dice-style';
import { createUserDiceImageTicket } from '@/lib/server/users/dice-style';
import { withUser } from '@/lib/utils/api/access/with-user';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/request/upload-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function POST(req: Request) {
    return withUser('create dice image ticket', async (userId) => {
        const blocked = await limitUploadTicket(
            userId,
            'user-dice-image-upload'
        );

        if (blocked) return blocked;

        const body = await parseBody(diceImageTicketSchema, req);

        if (body instanceof NextResponse) return body;

        const ticket = await createUserDiceImageTicket(
            userId,
            body.contentType
        );

        if (!ticket.ok) return errorResponse(ticket.message, 500);

        return NextResponse.json(ticket.value, {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
