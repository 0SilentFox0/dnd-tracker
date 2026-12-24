import { Prisma } from '@prisma/client';

import 'server-only';
import { layeredModels } from '@/lib/db/layer/config';

const tableOf = (model: string) =>
    Prisma.raw(
        `"${Prisma.dmmf.datamodel.models.find((m) => m.name === model)?.dbName ?? model}"`
    );

/** SQL twin of a layered read, for filters Prisma cannot express: stored rows under their public id, then the template rows the campaign neither hides nor overrides. The row is `t` in `columns` and `where`. */
export function visibleRows(
    model: string,
    campaignId: string,
    { where, columns = [] }: { where: Prisma.Sql; columns?: readonly string[] }
): Prisma.Sql {
    const { hideTable } = layeredModels()[model];

    const stored = tableOf(model);

    const picked = Prisma.raw(columns.map((c) => `, t."${c}"`).join(''));

    return Prisma.sql`
      SELECT CASE WHEN c."baseSourceId" IS NULL OR c."baseVersion" IS NULL THEN t.id ELSE COALESCE(t."sourceId", t.id) END AS id${picked}
      FROM ${stored} t JOIN campaigns c ON c.id = t."campaignId"
      WHERE t."campaignId" = ${campaignId} AND (${where})
      UNION ALL
      SELECT t.id${picked}
      FROM ${tableOf(`${model}Base`)} t JOIN campaigns c ON c."baseSourceId" = t."sourceCampaignId"
      WHERE c.id = ${campaignId}
        AND t."validFrom" <= c."baseVersion" AND (t."validTo" IS NULL OR t."validTo" > c."baseVersion")
        AND NOT EXISTS (SELECT 1 FROM campaign_content_hides h WHERE h."campaignId" = c.id AND h."table" = ${hideTable} AND h.id = t.id)
        AND NOT EXISTS (SELECT 1 FROM ${stored} o WHERE o."campaignId" = c.id AND (o."sourceId" = t.id OR o.id = t.id))
        AND (${where})`;
}
