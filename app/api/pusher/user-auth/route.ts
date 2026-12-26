import { NextResponse } from 'next/server';

import { readAuthParams } from '../auth/read-auth-params';

import { getSessionUserId } from '@/lib/auth';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { pusherServer } from '@/lib/pusher/server';
import { isUserBanned } from '@/lib/server/auth/banned';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

/** Ties the socket to the session user: only signed-in connections can be ended by `terminateUserConnections`. */
export async function POST(request: Request) {
    try {
        const userId = await getSessionUserId();

        if (!userId) return errorResponse(API_ERRORS.UNAUTHORIZED, 401);

        if (await isUserBanned(userId))
            return errorResponse(API_ERRORS.FORBIDDEN, 403);

        const params = await readAuthParams(request);

        if (!params) return errorResponse(API_ERRORS.INVALID_JSON, 400);

        if (typeof params.socket_id !== 'string')
            return errorResponse(API_ERRORS.MISSING_PUSHER_PARAMS, 400);

        return NextResponse.json(
            pusherServer.authenticateUser(params.socket_id, { id: userId })
        );
    } catch (error) {
        return handleApiError(error, { action: 'sign in to pusher' });
    }
}
