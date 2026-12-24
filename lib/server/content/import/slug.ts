import 'server-only';
import { prisma } from '@/lib/db';
import { modelDelegate } from '@/lib/db/model-delegate';
import { tableOfKind as bundleTable } from '@/lib/server/templates/bundle';
import type { ImportKind } from '@/types/content-import';

export interface KeyRow {
    id: string;
    name: string;
    slug: string | null;
}

export const tableOfKind = (kind: ImportKind) => bundleTable(kind)!;

const delegateOf = (kind: ImportKind) =>
    modelDelegate(prisma, tableOfKind(kind).delegate);

export async function loadKeys(
    campaignId: string,
    kind: ImportKind
): Promise<KeyRow[]> {
    const rows = await delegateOf(kind).findMany({
        where: { campaignId },
        select: { id: true, name: true, slug: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map(({ id, name, slug }) => ({
        id: String(id),
        name: String(name),
        slug: typeof slug === 'string' ? slug : null,
    }));
}

export async function writeSlug(
    campaignId: string,
    kind: ImportKind,
    id: string,
    slug: string
): Promise<void> {
    await delegateOf(kind).update({
        where: { id, campaignId },
        data: { slug },
    });
}
