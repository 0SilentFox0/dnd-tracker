import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { avatarCommitSchema } from '@/lib/schemas/account/profile';
import { commitUserAvatar, removeUserAvatar } from '@/lib/server/users/avatar';
import { withBody, withUser } from '@/lib/utils/api/access/with-user';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function PUT(req: Request) {
    return withBody(
        'commit avatar',
        req,
        avatarCommitSchema,
        async (userId, body) => {
            const r = await commitUserAvatar(userId, body.url);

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
    return withUser('remove avatar', async (userId) => {
        const r = await removeUserAvatar(userId);

        if (!r.ok) return errorResponse(r.message, 500);

        return NextResponse.json(r.value, {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
