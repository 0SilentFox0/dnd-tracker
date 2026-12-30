import { json, type SeedCtx, type Tx } from './lib';

export async function seedExtras(tx: Tx, { campaignId, pack }: SeedCtx) {
    await tx.campaignTrack.createMany({
        data: pack.tracks.map((track, index) => ({
            ...track,
            campaignId,
            kind: 'youtube',
            url: `https://www.youtube.com/watch?v=${track.youtubeId}`,
            sortOrder: index,
        })),
    });
    await tx.quest.createMany({
        data: pack.quests.map(({ objectives: _objectives, ...quest }) => ({
            ...quest,
            campaignId,
        })),
    });
    await tx.questObjective.createMany({
        data: pack.quests.flatMap((quest) =>
            quest.objectives.map((objective, index) => ({
                ...objective,
                questId: quest.id,
                sortOrder: index,
            }))
        ),
    });
    await tx.campaignLore.create({
        data: { campaignId, chapters: json(pack.lore) },
    });
}
