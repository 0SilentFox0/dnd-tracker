import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { diceStyleSchema } from '@/lib/schemas/dice-style';
import {
    clearUserDiceStyle,
    getUserDiceStyle,
    saveUserDiceStyle,
} from '@/lib/server/users/dice-style';
import { errorResponse } from '@/lib/utils/api/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { withBody, withUser } from '@/lib/utils/api/with-user';

export function GET() {
    return withUser('read dice style', async (userId) => {
        return NextResponse.json(
            { style: await getUserDiceStyle(userId) },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    });
}

export function PUT(req: Request) {
    return withBody(
        'save dice style',
        req,
        diceStyleSchema,
        async (userId, body) => {
            const r = await saveUserDiceStyle(userId, body);

            if (!r.ok)
                return errorResponse(
                    r.message,
                    r.message === API_ERRORS.NOT_FOUND ? 404 : 400
                );

            return NextResponse.json(
                { style: r.value },
                { headers: PRIVATE_NO_STORE_HEADERS }
            );
        }
    );
}

export function DELETE() {
    return withUser('reset dice style', async (userId) => {
        const r = await clearUserDiceStyle(userId);

        if (!r.ok) return errorResponse(r.message, 404);

        return NextResponse.json(r.value, {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
