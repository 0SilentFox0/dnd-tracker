import {
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    request,
} from '@/lib/api/client';
import type { CampaignRoleValue } from '@/lib/constants/campaign/campaigns';
import type { RulePresetId } from '@/lib/utils/rules/presets/ids';
import type { TemplateContentLocale } from '@/lib/utils/templates/manifest';
import type {
    ActiveSessions,
    Campaign,
    CampaignMember,
    CampaignSettings,
    CampaignWithWarnings,
    DmRequest,
} from '@/types/campaign/campaigns';

export async function getActiveSessions(): Promise<ActiveSessions> {
    return request<ActiveSessions>('/api/campaigns/active-battles?withShows=1');
}

export async function updateCampaign(
    campaignId: string,
    data: Partial<CampaignSettings>
): Promise<Campaign> {
    return campaignPatch<Campaign>(campaignId, '', data);
}

export async function getCampaign(campaignId: string): Promise<Campaign> {
    return campaignGet<Campaign>(campaignId, '');
}

export async function getCampaignMembers(
    campaignId: string
): Promise<CampaignMember[]> {
    return campaignGet<CampaignMember[]>(campaignId, '/members');
}

export async function createCampaign(data: {
    name: string;
    description?: string;
    maxLevel?: number;
    allowPlayerEdit?: boolean;
    templateId?: string;
    contentLocale?: TemplateContentLocale;
    critChoiceByDm?: boolean;
    system?: { key: string; modules?: string[] };
    rulesPreset?: RulePresetId;
}): Promise<CampaignWithWarnings> {
    return request<CampaignWithWarnings>('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}

export async function joinCampaign(inviteCode: string): Promise<{
    campaign: Pick<Campaign, 'id' | 'name'>;
}> {
    const data = await request<{ campaign: Pick<Campaign, 'id' | 'name'> }>('/api/campaigns/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
    });

    return { campaign: data.campaign };
}

export const rotateInviteCode = (campaignId: string) =>
    campaignPost<{ inviteCode: string }>(campaignId, '/invite-code', {});

export async function removeCampaignMember(
    campaignId: string,
    memberId: string
): Promise<{ success: boolean }> {
    return campaignDelete<{ success: boolean }>(
        campaignId,
        `/members/${memberId}`
    );
}

export async function setCampaignMemberRole(
    campaignId: string,
    memberId: string,
    role: CampaignRoleValue
): Promise<{ success: boolean }> {
    return campaignPatch<{ success: boolean }>(
        campaignId,
        `/members/${memberId}`,
        { role }
    );
}

export async function deleteCampaign(
    campaignId: string
): Promise<{ success: boolean }> {
    return campaignDelete<{ success: boolean }>(campaignId, '');
}

export const getGameClock = (campaignId: string) =>
    campaignGet<{ gameMinutes: number }>(campaignId, '/clock');

export const advanceGameClock = (campaignId: string, minutes: number) =>
    campaignPost<{ gameMinutes: number }>(campaignId, '/clock', { minutes });

export const getDmRequests = (campaignId: string) =>
    campaignGet<DmRequest[]>(campaignId, '/dm-requests');

export const answerDmRequest = (
    campaignId: string,
    logId: string,
    answer: string
) =>
    campaignPatch<{ id: string; answer: string; answeredAt: string }>(
        campaignId,
        `/dm-requests/${logId}`,
        { answer }
    );
