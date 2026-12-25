import 'server-only';
import { prisma } from '@/lib/db';

/** Hero notes belong to whoever controls the hero: nobody else reads them, the DM included. Heroes of others are absent from the map. */
export async function readOwnNotes(
    viewerId: string,
    heroIds: readonly string[]
): Promise<ReadonlyMap<string, string | null>> {
    if (!heroIds.length) return new Map();

    const rows = await prisma.character.findMany({
        where: { id: { in: [...heroIds] }, controlledBy: viewerId },
        select: { id: true, notes: true },
    });

    return new Map(rows.map((row) => [row.id, row.notes]));
}
