import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import type { CampaignMember } from '@/types/campaign/campaigns';

const isDm = ({ role }: CampaignMember) => role === CampaignRole.DM;

/** Owner picker of a player hero: the owner is required, so a campaign without players still offers its DM */
export const memberOptions = (members: readonly CampaignMember[]) =>
    [...members.filter((m) => !isDm(m)), ...members.filter(isDm)].map((m) => ({
        value: m.id,
        label: `${m.displayName}${m.email ? ` (${m.email})` : ''}${isDm(m) ? ' · DM' : ''}`,
    }));
