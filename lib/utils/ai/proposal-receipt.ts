import type { ScenarioPage } from '@/types/campaign/scenario';
import type { SlideDeck } from '@/types/media/show';

/** The apply route of stored proposals answers with the changed record; the caches are refreshed by a receipt. */
export const proposalReceipt = (
    proposalId: string,
    result: ScenarioPage | { deck: SlideDeck }
) => ({
    id: `legacy:${proposalId}`,
    status: 'applied' as const,
    effectsStatus: 'complete' as const,
    result: {
        data: null,
        affected: [
            'deck' in result
                ? { domain: 'show', id: result.deck.id, name: 'Show' }
                : { domain: 'scenario', id: result.id, name: 'Scenario' },
        ],
        warnings: [],
    },
});
