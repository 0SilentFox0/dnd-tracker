import { campaignPost, request } from '@/lib/api/client';
import type {
    Campaign,
    CampaignBundle,
    CampaignWithWarnings,
    TemplateList,
    TemplatePublishResult,
} from '@/types/campaign/campaigns';

export async function getTemplates(): Promise<TemplateList> {
    return request<TemplateList>('/api/templates');
}

const COMPRESS_FROM_CHARS = 1024 * 1024;

const gzip = (text: string) =>
    new Response(
        new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
    ).blob();

export async function importCampaign(data: {
    name: string;
    bundle: CampaignBundle;
}): Promise<CampaignWithWarnings> {
    const json = JSON.stringify(data);

    const compress =
        json.length > COMPRESS_FROM_CHARS &&
        typeof CompressionStream !== 'undefined';

    return request<CampaignWithWarnings>('/api/campaigns/import', {
        method: 'POST',
        ...(compress
            ? {
                  body: await gzip(json),
                  headers: { 'Content-Type': 'application/gzip' },
              }
            : { body: json }),
    });
}

export async function saveAsTemplate(
    campaignId: string,
    data: { name: string; description?: string }
): Promise<Campaign> {
    return campaignPost<Campaign>(campaignId, '/save-as-template', data);
}

export const publishTemplate = (campaignId: string) =>
    campaignPost<TemplatePublishResult>(campaignId, '/template/publish', {});

export const campaignExportUrl = (campaignId: string) =>
    `/api/campaigns/${campaignId}/export`;
