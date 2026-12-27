import type { PackPick } from '@/lib/utils/rules/share/export';
import type { EntryChoice } from '@/lib/utils/rules/share/plan';

export const rulesShareKeys = {
    export: (campaignId: string, pick: PackPick | null) =>
        ['rules-share-export', campaignId, pick] as const,
    source: (sourceCampaignId: string, revision: number) =>
        ['rules-share-source', sourceCampaignId, revision] as const,
    plan: (
        campaignId: string,
        revision: number,
        choices: Record<string, EntryChoice>
    ) => ['rules-share-plan', campaignId, revision, choices] as const,
    campaigns: () => ['rules-share-campaigns'] as const,
};
