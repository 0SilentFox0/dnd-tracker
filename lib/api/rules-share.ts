import { campaignGet, campaignPost, request } from '@/lib/api/client';
import type { PackPick } from '@/lib/utils/rules/share/export';
import type { EntryChoice } from '@/lib/utils/rules/share/plan';
import type {
    PackExport,
    PackImportAdded,
    PackImportPreview,
} from '@/lib/utils/rules/share/wire';
import type { Campaign } from '@/types/campaign/campaigns';

interface PackBody {
    pack: unknown;
    choices: Record<string, EntryChoice>;
}

export function getRulesPack(
    campaignId: string,
    pick?: PackPick
): Promise<PackExport> {
    const query = pick
        ? `?${new URLSearchParams({
              mechanics: pick.mechanics.join(','),
              scales: pick.scales.join(','),
          })}`
        : '';

    return campaignGet<PackExport>(campaignId, `/rules/pack${query}`);
}

export function previewRulesPack(
    campaignId: string,
    body: PackBody
): Promise<PackImportPreview> {
    return campaignPost<PackImportPreview>(campaignId, '/rules/pack', body);
}

export function addRulesPack(
    campaignId: string,
    body: PackBody & { basis: string }
): Promise<PackImportAdded> {
    return campaignPost<PackImportAdded>(campaignId, '/rules/pack', body);
}

export function listOwnCampaigns(): Promise<Campaign[]> {
    return request<Campaign[]>('/api/campaigns');
}
