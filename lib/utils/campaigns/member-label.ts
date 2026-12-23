import type { CampaignMember } from '@/types/campaigns';

export const memberLabel = ({
    displayName,
    email,
}: Pick<CampaignMember, 'displayName' | 'email'>) =>
    email ? `${displayName} (${email})` : displayName;
