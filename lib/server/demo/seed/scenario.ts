import { json, type SeedCtx, type Tx } from './lib';

export async function seedScenario(
    tx: Tx,
    { campaignId, pack: { scenario } }: SeedCtx
) {
    await tx.scenarioPage.createMany({
        data: scenario.pages.map(({ content, ...page }, index) => ({
            ...page,
            campaignId,
            arc: scenario.arc,
            status: 'ready',
            sortOrder: index,
            content: json(content),
        })),
    });

    for (const { slides, ...deck } of scenario.decks)
        await tx.slideDeck.create({
            data: { ...deck, campaignId, slides: json(slides) },
        });

    await tx.acquaintance.createMany({
        data: scenario.acquaintances.map((person) => ({
            ...person,
            campaignId,
        })),
    });
}
