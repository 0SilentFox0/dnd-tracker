import type { Prisma } from '@prisma/client';

import 'server-only';
import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import {
    isSummaryLogKind,
    loadSessionSources,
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
            if (!isSummaryLogKind(log.kind)) return null;

            const { key, params } = describeCharacterLog(
                { kind: log.kind, data: log.data },
                rules
            );

            return { key, ...(params && { params }) };
        },
        { levels: ruleSystemOf(rules).progression.levels }
    );

    const stored: Prisma.InputJsonObject = summary;

    await prisma.worldSession.update({
        where: { id: sessionId },
        data: { summary: stored },
    });

    return summary;
}
