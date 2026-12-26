import type { Prisma } from '@prisma/client';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { lockCharacters } from '@/lib/server/characters/lock';
import { BattleConflictError } from '@/lib/utils/battle/store/errors';

export interface HeroRead {
    id: string;
    updatedAt: Date;
}

/** The snapshots are built before the transaction: a sheet written since then (a rest, the stash) would be lost. */
export async function assertHeroesUnchanged(
    tx: Pick<Prisma.TransactionClient, '$queryRaw' | 'character'>,
    read: HeroRead[],
    created: { columns: { sourceType: string; sourceId: string } }[]
): Promise<void> {
    const ids = created.flatMap(({ columns }) =>
        columns.sourceType === ParticipantSourceType.CHARACTER
            ? [columns.sourceId]
            : []
    );

    if (!ids.length) return;

    await lockCharacters(tx, ids);

    // the versions that were read, not a clock: instances differ and a write is stamped before it commits
    const seen = new Map(read.map((r) => [r.id, r.updatedAt.getTime()]));

    const stored = await tx.character.findMany({
        where: { id: { in: ids } },
        select: { id: true, updatedAt: true },
    });

    if (
        stored.length !== new Set(ids).size ||
        stored.some((r) => seen.get(r.id) !== r.updatedAt.getTime())
    )
        throw new BattleConflictError();
}
