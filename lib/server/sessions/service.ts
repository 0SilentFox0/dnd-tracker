import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { announceSessionChange } from '@/lib/server/sessions/events';
import { readStartState } from '@/lib/server/sessions/start-state';
import { buildAndStoreSummary } from '@/lib/server/sessions/summary-store';
import {
    activeSessionId,
    startSession,
    toWorldSession,
    WorldSessionError,
} from '@/lib/server/world/session-store';
import type { SessionDetail, SessionEndReason } from '@/types/sessions';
import type { WorldSession } from '@/types/world';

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

    try {
        await buildAndStoreSummary(sessionId);
    } catch {
        console.error('[sessions] summary failed', { sessionId });
    }

    announceSessionChange(campaignId, { sessionId, active: false });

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

export const getActiveSession = (
    campaignId: string
): Promise<{ id: string; name: string; startedAt: Date } | null> =>
    prisma.worldSession.findFirst({
        where: { campaignId, endedAt: null },
        select: { id: true, name: true, startedAt: true },
    });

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
        } catch {
            console.error('[sessions] summary failed', { sessionId });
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
