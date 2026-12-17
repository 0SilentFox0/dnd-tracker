import type { Prisma } from '@prisma/client';

import 'server-only';
import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import {
    loadSessionSources,
    SUMMARY_LOG_KINDS,
} from '@/lib/server/sessions/summary-sources';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { buildSessionSummary } from '@/lib/utils/sessions/summary';
import type { SessionStartState, SessionSummary } from '@/types/sessions';

export async function buildAndStoreSummary(
    sessionId: string
): Promise<SessionSummary | null> {
    const row = await prisma.worldSession.findUnique({
        where: { id: sessionId },
        select: {
            campaignId: true,
            startedAt: true,
            endedAt: true,
            startState: true,
            campaign: { select: { rules: true } },
        },
    });

    if (!row?.endedAt) return null;

    const window = { start: row.startedAt, end: row.endedAt };

    const rules = parseRules(row.campaign.rules);

    const sources = await loadSessionSources(
        row.campaignId,
        window,
        row.startState as SessionStartState | null,
        sessionId
    );

    const summary = buildSessionSummary(
        sources,
        window,
        (log) => {
            if (!SUMMARY_LOG_KINDS.includes(log.kind)) return null;

            const { key, params } = describeCharacterLog(
                { kind: log.kind as never, data: log.data },
                rules
            );

            return { key, ...(params && { params }) };
        },
        { levels: ruleSystemOf(rules).progression.levels }
    );

    await prisma.worldSession.update({
        where: { id: sessionId },
        data: { summary: summary as unknown as Prisma.InputJsonValue },
    });

    return summary;
}
