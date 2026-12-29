import { campaignGet, campaignPatch, campaignPost } from '@/lib/api/client';
import type { RulesetPatch } from '@/lib/utils/rules';
import type {
    ActionFacts,
    CampaignRulesView,
    ConditionUsage,
    MagicFacts,
} from '@/types/campaign/campaigns';
import type { MagicConversion } from '@/types/magic-conversion';

export function getCampaignRules(
    campaignId: string
): Promise<CampaignRulesView> {
    return campaignGet<CampaignRulesView>(campaignId, '/rules');
}

export function getActionFacts(campaignId: string): Promise<ActionFacts> {
    return campaignGet<ActionFacts>(campaignId, '/rules/action-facts');
}

export function getMagicFacts(campaignId: string): Promise<MagicFacts> {
    return campaignGet<MagicFacts>(campaignId, '/rules/magic-facts');
}

export function updateCampaignRules(
    campaignId: string,
    patch: RulesetPatch
): Promise<CampaignRulesView> {
    return campaignPatch<CampaignRulesView>(campaignId, '/rules', patch);
}

export function previewMagicConversion(
    campaignId: string,
    patch: RulesetPatch
): Promise<{ conversion: MagicConversion | null }> {
    return campaignPost<{ conversion: MagicConversion | null }>(
        campaignId,
        '/rules/magic-conversion',
        patch
    );
}

export function getCustomConditionUsage(
    campaignId: string,
    key: string
): Promise<ConditionUsage> {
    return campaignGet<ConditionUsage>(
        campaignId,
        `/rules/custom-conditions/${key.slice('custom:'.length)}/usage`
    );
}

export function removeCustomConditions(
    campaignId: string,
    keys: string[]
): Promise<CampaignRulesView> {
    return updateCampaignRules(campaignId, { removeCustomConditions: keys });
}
