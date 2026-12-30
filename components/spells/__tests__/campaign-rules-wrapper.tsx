import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { campaignKeys } from '@/lib/hooks/campaigns';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

/** A wrapper whose campaign rules are already loaded; `layers` overrides the payment */
export function campaignRulesWrapper(
    layers: Partial<Ruleset['magicLayers']> = {},
    campaignId = 'c1'
) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(campaignKeys.rules(campaignId), {
        ...DEFAULT_RULES,
        magicLayers: { ...DEFAULT_RULES.magicLayers, ...layers },
    });

    return function CampaignRules({ children }: { children: ReactNode }) {
        return (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
    };
}
