import { json, MAPS, type SeedCtx, type Tx } from './lib';

import { demoGmNotes, demoSceneContent } from '@/data/example-demo-content';
import { demoExtraPages } from '@/data/example-demo-extra';

export async function seedScenario(
    tx: Tx,
    { campaignId, ids }: SeedCtx,
    resolve: { unit: (name: string) => string; spell: (name: string) => string }
) {
        const pageRows = [
            {
                id: ids.pages.scene,
                campaignId: campaignId,
                kind: 'scene',
                arc: 'The Bell Beneath Briarwood',
                title: 'The Bell Beneath Briarwood',
                subtitle:
                    'A 5e adventure of listening, roots and second chances',
                status: 'ready',
                sortOrder: 0,
                content: json(demoSceneContent(ids)),
                searchText:
                    'Alderwake Ivo Tamsin listening grove three bowls Briar Warden maze Root Vault',
            },
            {
                id: ids.pages.notes,
                campaignId: campaignId,
                kind: 'note',
                arc: 'The Bell Beneath Briarwood',
                title: 'GM notes · running the one-shot',
                subtitle: 'Pacing, NPC cues and alternate outcomes',
                status: 'ready',
                sortOrder: 1,
                content: json(demoGmNotes(ids)),
                searchText: 'GM notes NPC pacing Warden outcomes',
            },
        ];

        const extraPages = demoExtraPages(ids, resolve).map(
            ({ content, ...page }) => ({
                ...page,
                campaignId: campaignId,
                arc: 'The Bell Beneath Briarwood',
                status: 'ready',
                content: json(content),
            })
        );

        await tx.scenarioPage.createMany({ data: [...pageRows, ...extraPages] });
        await tx.slideDeck.create({
            data: {
                id: ids.deck,
                campaignId: campaignId,
                title: 'Listening Grove · music and map',
                scenarioPageId: ids.pages.scene,
                slides: json([
                    {
                        id: 'grove-slide',
                        imageUrl: MAPS.grove,
                        title: 'The listening bowls',
                        caption: 'Sound the notes: droplet, leaf, mountain.',
                        trackId: ids.tracks.ambience,
                    },
                    {
                        id: 'grove-puzzle',
                        imageUrl: MAPS.grove,
                        title: 'Three-tone gate',
                        kind: 'puzzle',
                        puzzle: {
                            cut: 'organic',
                            count: 12,
                            seed: 5321,
                            imageWidth: 3000,
                            imageHeight: 3256,
                        },
                        trackId: ids.tracks.ambience,
                    },
                ]),
            },
        });
        await tx.slideDeck.create({
            data: {
                id: ids.deckRoad,
                campaignId: campaignId,
                title: 'Alderwake and the road',
                scenarioPageId: ids.pages.road,
                slides: json([
                    {
                        id: 'road-village',
                        imageUrl: MAPS.alderwake,
                        title: 'Alderwake',
                        caption: 'Three bell ropes, no bells.',
                        trackId: ids.tracks.campfire,
                    },
                    {
                        id: 'road-world',
                        imageUrl: MAPS.world,
                        title: 'Briarwood and the creek',
                        caption: 'The road runs from the village to the grove.',
                        trackId: ids.tracks.campfire,
                    },
                    {
                        id: 'road-tower',
                        imageUrl: MAPS.vault,
                        title: 'The ruined bell tower',
                        caption: 'A cracked bell and fresh tuning marks.',
                        trackId: ids.tracks.whisper,
                    },
                ]),
            },
        });
        await tx.acquaintance.createMany({
            data: [
                {
                    id: ids.acquaintances.mara,
                    campaignId: campaignId,
                    kind: 'npc',
                    name: 'Mara Venn',
                    description:
                        'A patient trail keeper who can read the old listening marks.',
                    sourcePageId: ids.pages.scene,
                    sourceSectionId: ids.sections.grove,
                },
                {
                    id: ids.acquaintances.ivo,
                    campaignId: campaignId,
                    kind: 'npc',
                    name: 'Ivo Pell',
                    description:
                        'A blunt, kind bellmaker who knows the old three-note rhyme.',
                    sourcePageId: ids.pages.scene,
                    sourceSectionId: ids.sections.village,
                },
                {
                    id: ids.acquaintances.tamsin,
                    campaignId: campaignId,
                    kind: 'npc',
                    name: 'Tamsin Reed',
                    description:
                        'An eager courier who saw lanterns move against the wind.',
                    sourcePageId: ids.pages.scene,
                    sourceSectionId: ids.sections.village,
                },
            ],
        });
}
