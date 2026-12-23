'use client';

import {
    useCampaignRules,
    useCampaignSystemSelection,
} from '@/lib/hooks/campaigns';
import {
    RULE_SYSTEM_REGISTRY,
    type RuleSystemDefinition,
    ruleSystemOf,
} from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

export interface CampaignSystem {
    def: RuleSystemDefinition;
    system: SystemSelection;
    ready: boolean;
}

/** For callers that only learn the fallback key inside a render callback (the sheet loads after the hook position) */
export function useCampaignSystemOf(
    campaignId: string
): (fallbackKey: string) => CampaignSystem {
    const { data: rules } = useCampaignRules(campaignId);

    const seeded = useCampaignSystemSelection(campaignId);

    const system = rules?.system ?? seeded;

    const ready = !!rules;

    return (fallbackKey) =>
        system
            ? { def: ruleSystemOf({ system }), system, ready }
            : {
                  def: RULE_SYSTEM_REGISTRY[fallbackKey],
                  system: { key: fallbackKey },
                  ready,
              };
}

export function useCampaignSystem(
    campaignId: string,
    fallbackKey: string
): CampaignSystem {
    return useCampaignSystemOf(campaignId)(fallbackKey);
}
