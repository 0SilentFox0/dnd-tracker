import { campaignGet, campaignPost } from '@/lib/api/client';
import type { CampaignRulesView } from '@/types/campaign/campaigns';
import type {
    RulesVersionPreview,
    RulesVersionSummary,
} from '@/types/rules-history';

export const getRulesVersions = (
    campaignId: string
): Promise<RulesVersionSummary[]> =>
    campaignGet<RulesVersionSummary[]>(campaignId, '/rules/versions');

export const getRulesVersion = (
    campaignId: string,
    number: number
): Promise<RulesVersionPreview> =>
    campaignGet<RulesVersionPreview>(campaignId, `/rules/versions/${number}`);

export const restoreRulesVersion = (
    campaignId: string,
    number: number,
    body: { expected: string; conversion?: string }
): Promise<CampaignRulesView> =>
    campaignPost<CampaignRulesView>(
        campaignId,
        `/rules/versions/${number}/restore`,
        body
    );
