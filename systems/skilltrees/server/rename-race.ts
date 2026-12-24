import type { RaceRenameWriter } from '@/lib/server/systems/types';

export const renameTreeRace: RaceRenameWriter = async (
    tx,
    { campaignId, from, to }
) => {
    await tx.skillTree.updateMany({
        where: { campaignId, race: { equals: from, mode: 'insensitive' } },
        data: { race: to },
    });
};
