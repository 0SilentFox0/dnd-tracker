import 'server-only';
import { prisma } from '@/lib/db';
import { modelDelegate } from '@/lib/db/model-delegate';
import { tableOfKind } from '@/lib/server/templates/bundle';
import type { IdName } from '@/types/common';

export async function loadCopyNames(
    campaignId: string,
    kind: string
): Promise<IdName[]> {
    if (kind === 'maps')
        return prisma.battleMap.findMany({
            where: { campaignId },
            select: { id: true, name: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        });

    const table = tableOfKind(kind);

    if (!table) return [];

    const field = table.columns.includes('name') ? 'name' : 'title';

    const orderBy = table.columns.includes('createdAt')
        ? [{ createdAt: 'asc' }, { id: 'asc' }]
        : [{ id: 'asc' }];

    const rows = await modelDelegate(prisma, table.delegate).findMany({
        where: { campaignId },
        select: { id: true, [field]: true },
        orderBy,
    });

    return rows.map((r) => ({
        id: String(r.id),
        name: String(r[field] ?? ''),
    }));
}
