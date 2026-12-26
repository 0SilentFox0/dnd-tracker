import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { diceImageCommitSchema } from '@/lib/schemas/account/dice-style';
import {
    commitUserDiceImage,
    removeUserDiceImages,
} from '@/lib/server/users/dice-style';
import { withBody, withUser } from '@/lib/utils/api/access/with-user';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function PUT(req: Request) {
    return withBody(
        'commit dice image',
        req,
        diceImageCommitSchema,
        async (userId, body) => {
            const r = await commitUserDiceImage(userId, body.url);

            if (!r.ok)
                return errorResponse(
                    r.message,
                    r.message === API_ERRORS.INTERNAL ? 500 : 400
                );

            return NextResponse.json(r.value, {
                headers: PRIVATE_NO_STORE_HEADERS,
            });
        }
    );
}

export function DELETE() {
    return withUser('remove dice image', async (userId) => {
        await removeUserDiceImages(userId);

        return NextResponse.json(
            { ok: true },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    });
}
