import 'server-only';
import { prisma } from '@/lib/db';
import type { SessionStartState } from '@/types/campaign/sessions';

type PlayedRow = { id: string; playedIds: string[] };

export async function readStartState(
    campaignId: string
): Promise<SessionStartState> {
    const [quests, played] = await Promise.all([
        prisma.quest.findMany({
            where: { campaignId },
            select: {
                id: true,
                status: true,
                objectives: {
                    where: { completed: true },
                    select: { id: true },
                },
            },
        }),
        prisma.$queryRaw<PlayedRow[]>`
            SELECT p.id,
                COALESCE(jsonb_path_query_array(p.content, '$.sections[*] ? (@.played == true).id'), '[]'::jsonb) AS "playedIds"
            FROM scenario_pages p
            WHERE p."campaignId" = ${campaignId}
                AND p.kind = 'scene'
                AND jsonb_path_exists(p.content, '$.sections[*] ? (@.played == true)')`,
    ]);

    return {
        quests: quests.map((q) => ({
            id: q.id,
            status: q.status,
            doneObjectiveIds: q.objectives.map((o) => o.id),
        })),
        playedSections: played.map((p) => ({
            pageId: p.id,
            ids: p.playedIds,
        })),
    };
}
