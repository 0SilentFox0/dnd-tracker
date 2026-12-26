import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { paletteSchema } from '@/lib/schemas/account/theme';
import { getUserPalette, saveUserPalette } from '@/lib/server/users/palette';
import { withBody, withUser } from '@/lib/utils/api/access/with-user';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export function GET() {
    return withUser('read palette', async (userId) => {
        return NextResponse.json(
            { userId, palette: await getUserPalette(userId) },
            { headers: PRIVATE_NO_STORE_HEADERS }
        );
    });
}

export function PUT(req: Request) {
    return withBody(
        'save palette',
        req,
        paletteSchema,
        async (userId, body) => {
            if (!(await saveUserPalette(userId, body.palette)))
                return errorResponse(API_ERRORS.NOT_FOUND, 404);

            return NextResponse.json(
                { userId, palette: body.palette },
                { headers: PRIVATE_NO_STORE_HEADERS }
            );
        }
    );
}
