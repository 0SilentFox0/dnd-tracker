import type { SlideDeckSummary } from '@/types/show';

export const inScene = (sceneId?: string) => (d: SlideDeckSummary) =>
    !!sceneId && d.scenarioPageId === sceneId;

const option = (d: SlideDeckSummary) => ({
    value: d.id,
    label: `${d.title} (${d.slideCount})`,
});

/** Decks of this scene first; without any of them the list is flat. */
export function deckGroups(
    labels: { own: string; other: string },
    decks: SlideDeckSummary[],
    sceneId?: string
) {
    const own = decks.filter(inScene(sceneId));

    const rest = decks.filter((d) => !inScene(sceneId)(d));

    if (own.length === 0) return { options: rest.map(option) };

    return {
        groups: [
            { label: labels.own, options: own.map(option) },
            ...(rest.length > 0
                ? [{ label: labels.other, options: rest.map(option) }]
                : []),
        ],
    };
}

export type DeckGroups = ReturnType<typeof deckGroups>;
