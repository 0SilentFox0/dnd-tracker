import { json, type SeedCtx, type Tx } from './lib';

import { demoArtifacts, demoArtifactSet, demoQuests, demoTracks } from '@/data/example-demo-extra';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema/ability';

export async function seedExtras(tx: Tx, { campaignId, ids }: SeedCtx) {
    const tracksList = demoTracks(ids);

    const quests = demoQuests(ids);

    const artifacts = demoArtifacts(ids);

    const artifactSet = demoArtifactSet(ids);

        await tx.campaignTrack.createMany({
            data: [
                {
                    id: ids.tracks.ambience,
                    title: '1 hour of Ambient Fantasy Music | Enchanted Forest',
                    youtubeId: 'uHD_AnjCRtc',
                },
                ...tracksList,
            ].map((track, index) => ({
                ...track,
                campaignId: campaignId,
                kind: 'youtube',
                url: `https://www.youtube.com/watch?v=${track.youtubeId}`,
                sortOrder: index,
            })),
        });
        await tx.quest.createMany({
            data: quests.map(({ objectives: _objectives, ...quest }) => ({
                ...quest,
                campaignId: campaignId,
            })),
        });
        await tx.questObjective.createMany({
            data: quests.flatMap((quest) =>
                quest.objectives.map((objective, index) => ({
                    questId: quest.id,
                    title: objective.title,
                    completed: objective.completed,
                    visible: !(quest.id === ids.quests.warden && index === 1),
                    sortOrder: index,
                }))
            ),
        });
        await tx.artifactSet.create({
            data: {
                id: artifactSet.id,
                campaignId: campaignId,
                name: artifactSet.name,
                description: artifactSet.description,
                abilities: json(AbilitiesSchema.parse(artifactSet.abilities)),
            },
        });
        await tx.artifact.createMany({
            data: artifacts.map((artifact) => ({
                ...artifact,
                campaignId: campaignId,
                abilities: json(AbilitiesSchema.parse(artifact.abilities)),
            })),
        });
}
