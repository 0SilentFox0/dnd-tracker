import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { diceImageCommitSchema } from '@/lib/schemas/dice-style';
import {
    commitUserDiceImage,
    removeUserDiceImages,
} from '@/lib/server/users/dice-style';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function PUT(req: Request) {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        const body = await parseBody(diceImageCommitSchema, req);

        if (body instanceof NextResponse) return body;

        const r = await commitUserDiceImage(auth.userId, body.url);

        if (!r.ok)
            return errorResponse(
                r.message,
                r.message === API_ERRORS.INTERNAL ? 500 : 400
            );

        return NextResponse.json(r.value, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch (error) {
        return handleApiError(error, { action: 'commit dice image' });
    }
}

export async function DELETE() {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        await removeUserDiceImages(auth.userId);

        return NextResponse.json(
            { ok: true },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    } catch (error) {
        return handleApiError(error, { action: 'remove dice image' });
    }
}
