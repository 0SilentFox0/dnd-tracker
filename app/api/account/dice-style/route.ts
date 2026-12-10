import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { diceStyleSchema } from '@/lib/schemas/dice-style';
import {
    clearUserDiceStyle,
    getUserDiceStyle,
    saveUserDiceStyle,
} from '@/lib/server/users/dice-style';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function GET() {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        return NextResponse.json(
            { style: await getUserDiceStyle(auth.userId) },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    } catch (error) {
        return handleApiError(error, { action: 'read dice style' });
    }
}

export async function PUT(req: Request) {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        const body = await parseBody(diceStyleSchema, req);

        if (body instanceof NextResponse) return body;

        const r = await saveUserDiceStyle(auth.userId, body);

        if (!r.ok)
            return errorResponse(
                r.message,
                r.message === API_ERRORS.NOT_FOUND ? 404 : 400
            );

        return NextResponse.json(
            { style: r.value },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    } catch (error) {
        return handleApiError(error, { action: 'save dice style' });
    }
}

export async function DELETE() {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        const r = await clearUserDiceStyle(auth.userId);

        if (!r.ok) return errorResponse(r.message, 404);

        return NextResponse.json(r.value, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (error) {
        return handleApiError(error, { action: 'reset dice style' });
    }
}
