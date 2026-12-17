import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { SESSION_START_RATE_LIMIT } from '@/lib/constants/sessions';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { getTranslator } from '@/lib/i18n/translator';
import {
    endGameSessionSchema,
    startGameSessionSchema,
} from '@/lib/schemas/sessions';
import { lastActivityAt } from '@/lib/server/sessions/activity';
import {
    endGameSession,
    endIfIdle,
    getActiveSession,
    getSessionDetail,
    startGameSession,
} from '@/lib/server/sessions/service';
import {
    toWorldSession,
    WorldSessionError,
} from '@/lib/server/world/session-store';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withAccess, withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/rate-limit';
import { requireNonDemoDM } from '@/lib/utils/api/require-non-demo-dm';
import type {
    ActiveSessionResponse,
    GameSessionView,
    SessionEndReason,
} from '@/types/sessions';
import type { WorldSession } from '@/types/world';

const toView = (session: WorldSession): GameSessionView => ({
    id: session.id,
    name: session.name,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    endReason: session.endReason as SessionEndReason | null,
});

const sessionError = (e: unknown) =>
    e instanceof WorldSessionError ? errorResponse(e.code, 409) : null;

export async function sessionsStartHandler(req: Request, campaignId: string) {
    try {
        const access = await requireNonDemoDM(campaignId);

        if (access instanceof NextResponse) return access;

        const body = await parseBody(startGameSessionSchema, req);

        if (body instanceof NextResponse) return body;

        const rate = await checkRateLimit({
            userId: access.userId,
            scope: 'session-start',
            battleId: campaignId,
            ...SESSION_START_RATE_LIMIT,
        });

        if (!rate.allowed) return rateLimitResponse(rate);

        const name = body.name ?? (await defaultName(campaignId));

        try {
            const created = await startGameSession(campaignId, {
                ...body,
                name,
                byUserId: access.userId,
            });

            return NextResponse.json(toView(created), { status: 201 });
        } catch (e) {
            return sessionError(e) ?? handleApiError(e, { action: 'start session' });
        }
    } catch (error) {
        return handleApiError(error, { action: 'start session' });
    }
}

async function defaultName(campaignId: string) {
    const [count, locale] = await Promise.all([
        prisma.worldSession.count({ where: { campaignId } }),
        getRequestLocale(),
    ]);

    return (await getTranslator(locale, 'session'))('defaultName', {
        n: count + 1,
    });
}

export function activeSessionHandler(campaignId: string) {
    return withAccess(campaignId, 'get active session', async () => {
        const session = await getActiveSession(campaignId);

        const body: ActiveSessionResponse = {
            session: session && {
                id: session.id,
                name: session.name,
                startedAt: session.startedAt.toISOString(),
            },
            call: { configured: false, voice: false, video: false },
        };

        return NextResponse.json(body);
    });
}

export function sessionDetailHandler(campaignId: string, sessionId: string) {
    return withDM(campaignId, 'get session detail', async () => {
        const detail = await getSessionDetail(campaignId, sessionId);

        return detail
            ? NextResponse.json(detail)
            : errorResponse(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);
    });
}

export function sessionEndHandler(
    req: Request,
    campaignId: string,
    sessionId: string
) {
    return withDM(campaignId, 'end session', async () => {
        const body = await parseBody(endGameSessionSchema, req);

        if (body instanceof NextResponse) return body;

        const owned = await prisma.worldSession.findFirst({
            where: { id: sessionId, campaignId },
            select: { id: true, startedAt: true, endedAt: true },
        });

        if (!owned) return errorResponse(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);

        if (body.reason === 'idle' && !owned.endedAt) {
            if (!(await endIfIdle(campaignId, owned))) {
                const last = await lastActivityAt(campaignId, owned.startedAt);

                return NextResponse.json(
                    {
                        error: API_ERRORS.SESSION_NOT_IDLE,
                        lastActivityAt: last.toISOString(),
                    },
                    { status: 409 }
                );
            }

            const row = await prisma.worldSession.findFirst({
                where: { id: sessionId, campaignId },
            });

            return row
                ? NextResponse.json(toView(toWorldSession(row)))
                : errorResponse(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);
        }

        const ended = await endGameSession(campaignId, sessionId, body.reason);

        return NextResponse.json(toView(ended));
    });
}
