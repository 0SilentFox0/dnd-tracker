import { prisma } from '@/lib/db';

/** One boolean row instead of building full participants; `to_jsonb` fixes the `"event": "rest"` spacing */
export async function campaignHasRestAbilities(
    campaignId: string
): Promise<boolean> {
    const rows = await prisma.$queryRaw<{ found: boolean }[]>`
        SELECT (
            EXISTS (SELECT 1 FROM feats t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM races t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM artifacts t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM artifact_sets t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM skills t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM classes t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
            OR EXISTS (SELECT 1 FROM backgrounds t WHERE t."campaignId" = ${campaignId} AND to_jsonb(t)::text ~ '"event": ?"rest"')
        ) AS found
    `;

    return rows[0]?.found ?? true;
}
