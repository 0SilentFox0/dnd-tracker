import { after } from 'next/server';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind } from '@/lib/constants/campaign/campaigns';
import { SESSION_IDLE_MINUTES } from '@/lib/constants/campaign/sessions';
import { prisma } from '@/lib/db';
import { callPresence, closeCallRoom, isCallConfigured } from '@/lib/server/call/livekit';
import { lastActivityAt } from '@/lib/server/sessions/activity';
import { announceSessionChange } from '@/lib/server/sessions/events';
import { readStartState } from '@/lib/server/sessions/start-state';
import { buildAndStoreSummary } from '@/lib/server/sessions/summary-store';
import {
    activeSessionId,
    startSession,
    toWorldSession,
    WorldSessionError,
} from '@/lib/server/world/session-store';
import { logger } from '@/lib/utils/common/logger';
import { isSessionIdle } from '@/lib/utils/sessions/idle';
import type { SessionDetail, SessionEndReason } from '@/types/campaign/sessions';
import type { WorldSession } from '@/types/campaign/world';

export async function endGameSession(
    campaignId: string,
    sessionId: string,
    reason: SessionEndReason,
    opts: { endedAt?: Date } = {}
): Promise<WorldSession> {
    const { count } = await prisma.worldSession.updateMany({
        where: { id: sessionId, campaignId, endedAt: null },
        data: { endedAt: opts.endedAt ?? new Date(), endReason: reason },
    });

    const row = await prisma.worldSession.findFirst({
        where: { id: sessionId, campaignId },
    });

    if (!row) throw new WorldSessionError(API_ERRORS.WORLD_SESSION_NOT_FOUND);

    if (count === 0) return toWorldSession(row);

    announceSessionChange(campaignId, { sessionId, active: false });

    after(async () => {
        try {
            await buildAndStoreSummary(sessionId);
        } catch (err) {
            logger.error('[sessions] summary failed', { sessionId }, err);
        }
    });

    if (isCallConfigured()) after(() => closeCallRoom(sessionId));

    return toWorldSession(row);
}

export async function startGameSession(
    campaignId: string,
    input: {
        name: string;
        description?: string;
        color?: string;
        byUserId: string | null;
    }
): Promise<WorldSession> {
    const activeId = await activeSessionId(campaignId);

    if (activeId) await endGameSession(campaignId, activeId, 'replaced');

    const { byUserId, ...data } = input;

    const created = await startSession(campaignId, data, {
        startState: await readStartState(campaignId),
        startedById: byUserId,
    });

    announceSessionChange(campaignId, { sessionId: created.id, active: true });

    return created;
}

const IDLE_BATCH = 200;

export async function endIfIdle(
    campaignId: string,
    session: { id: string; startedAt: Date },
    now: Date = new Date()
): Promise<
    { ended: false; last: Date } | { ended: true; last: Date; session: WorldSession }
> {
    if (now.getTime() - session.startedAt.getTime() < SESSION_IDLE_MINUTES * 60_000)
        return { ended: false, last: session.startedAt };

    const last = await lastActivityAt(campaignId, session.startedAt);

    if (!isSessionIdle(last, now)) return { ended: false, last };

    const presence = await callPresence(session.id);

    // an unreachable LiveKit counts as present only for 2 idle windows, then the session may end
    const unknownGrace =
        presence === 'unknown' &&
        now.getTime() - last.getTime() < 2 * SESSION_IDLE_MINUTES * 60_000;

    if (presence === 'present' || unknownGrace) return { ended: false, last: now };

    // the window end is exclusive, so +1 ms keeps the last activity row inside the summary
    const ended = await endGameSession(campaignId, session.id, 'idle', {
        endedAt: new Date(last.getTime() + 1),
    });

    return { ended: true, last, session: ended };
}

const IDLE_CHECK_THROTTLE_MS = 60_000;

// best effort per serverless instance
const idleChecks = new Map<string, number>();

function recentlyChecked(sessionId: string): boolean {
    const now = Date.now();

    if (idleChecks.size > 100)
        for (const [id, at] of idleChecks)
            if (now - at > IDLE_CHECK_THROTTLE_MS) idleChecks.delete(id);

    const at = idleChecks.get(sessionId);

    return at !== undefined && now - at < IDLE_CHECK_THROTTLE_MS;
}

export async function getActiveSession(
    campaignId: string
): Promise<{ id: string; name: string; startedAt: Date } | null> {
    const session = await prisma.worldSession.findFirst({
        where: { campaignId, endedAt: null },
        select: { id: true, name: true, startedAt: true },
    });

    if (!session) return null;

    if (recentlyChecked(session.id)) return session;

    const { ended } = await endIfIdle(campaignId, session);

    if (ended) return null;

    idleChecks.set(session.id, Date.now());

    return session;
}

// uses after() through endGameSession: call only from a request scope
export async function endIdleSessions(
    now: Date = new Date()
): Promise<{ ended: number; failed: number }> {
    const stale = await prisma.worldSession.findMany({
        where: {
            endedAt: null,
            startedAt: {
                lt: new Date(now.getTime() - SESSION_IDLE_MINUTES * 60_000),
            },
            campaign: { demoOwnerId: null, kind: CampaignKind.CAMPAIGN },
        },
        select: { id: true, campaignId: true, startedAt: true },
        orderBy: { startedAt: 'asc' },
        take: IDLE_BATCH,
    });

    const total = { ended: 0, failed: 0 };

    for (const session of stale) {
        try {
            if ((await endIfIdle(session.campaignId, session, now)).ended)
                total.ended += 1;
        } catch (err) {
            total.failed += 1;
            logger.warn('[sessions] idle end failed', { sessionId: session.id }, err);
        }
    }

    return total;
}

export async function getSessionDetail(
    campaignId: string,
    sessionId: string
): Promise<SessionDetail | null> {
    const row = await prisma.worldSession.findFirst({
        where: { id: sessionId, campaignId },
    });

    if (!row) return null;

    let summary = row.summary as SessionDetail['summary'];

    if (row.endedAt && !summary) {
        try {
            summary = await buildAndStoreSummary(sessionId);
        } catch (err) {
            logger.error('[sessions] summary failed', { sessionId }, err);
        }
    }

    return {
        id: row.id,
        name: row.name,
        startedAt: row.startedAt.toISOString(),
        endedAt: row.endedAt?.toISOString() ?? null,
        endReason: row.endReason as SessionDetail['endReason'],
        summary,
    };
}
