import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { createSessionSchema, updateSessionSchema } from '@/lib/schemas/campaign/world';
import { endGameSession, startGameSession } from '@/lib/server/sessions/service';
import {
    listSessions,
    toWorldSession,
    WorldSessionError,
} from '@/lib/server/world/session-store';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

const ownedSession = (campaignId: string, sessionId: string) =>
    loadOwned(
        prisma.worldSession.findUnique({ where: { id: sessionId } }),
        campaignId,
        API_ERRORS.WORLD_SESSION_NOT_FOUND
    );

export function sessionsListHandler(campaignId: string) {
    return withDM(campaignId, 'list world sessions', async () =>
        NextResponse.json(await listSessions(campaignId, { withCounts: true }))
    );
}

export function sessionStartHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'start world session', async (access) => {
        const body = await parseBody(createSessionSchema, req);

        if (body instanceof NextResponse) return body;

        try {
            const created = await startGameSession(campaignId, {
                ...body,
                byUserId: access.userId,
            });

            return NextResponse.json(created, { status: 201 });
        } catch (e) {
            if (e instanceof WorldSessionError)
                return errorResponse(e.code, 409);

            throw e;
        }
    });
}

export function sessionPatchHandler(
    req: Request,
    campaignId: string,
    sessionId: string
) {
    return withDM(campaignId, 'update world session', async () => {
        const body = await parseBody(updateSessionSchema, req);

        if (body instanceof NextResponse) return body;

        const session = await ownedSession(campaignId, sessionId);

        if (session instanceof NextResponse) return session;

        const { end, ...fields } = body;

        const hasFields = Object.keys(fields).length > 0;

        const endsNow = !!end && !session.endedAt;

        if (endsNow) await endGameSession(campaignId, sessionId, 'dm');

        const updated = hasFields
            ? await prisma.worldSession.update({
                  where: { id: sessionId },
                  data: fields,
              })
            : await prisma.worldSession.findUniqueOrThrow({
                  where: { id: sessionId },
              });

        if (hasFields || !endsNow) publishWorldChanged(campaignId, null, { kind: 'session' });

        return NextResponse.json(toWorldSession(updated));
    });
}

export function sessionDeleteHandler(campaignId: string, sessionId: string) {
    return withDM(campaignId, 'delete world session', async () => {
        const session = await ownedSession(campaignId, sessionId);

        if (session instanceof NextResponse) return session;

        await prisma.worldSession.delete({ where: { id: sessionId } });

        publishWorldChanged(campaignId, null, { kind: 'session' });

        return NextResponse.json({ ok: true });
    });
}
