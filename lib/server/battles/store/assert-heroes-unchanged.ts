import type { Prisma } from '@prisma/client';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { lockCharacters } from '@/lib/server/characters/lock';
import { BattleConflictError } from '@/lib/utils/battle/store/errors';

/** The snapshots are built before the transaction: a sheet written since then (a rest, the stash) would be lost. */
export async function assertHeroesUnchanged(
    tx: Pick<Prisma.TransactionClient, '$queryRaw' | 'character'>,
    readAt: Date,
    created: { columns: { sourceType: string; sourceId: string } }[]
): Promise<void> {
    const ids = created.flatMap(({ columns }) =>
        columns.sourceType === ParticipantSourceType.CHARACTER
            ? [columns.sourceId]
            : []
    );

    if (!ids.length) return;

    await lockCharacters(tx, ids);

    const written = await tx.character.findFirst({
        where: { id: { in: ids }, updatedAt: { gte: readAt } },
        select: { id: true },
    });

    if (written) throw new BattleConflictError();
}
