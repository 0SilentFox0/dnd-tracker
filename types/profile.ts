export interface ProfileCampaign {
    id: string;
    name: string;
    role: string;
    updatedAt: string;
}

export interface ProfileCharacter {
    id: string;
    name: string;
    /** Null = the heroes of this campaign have no levels */
    level: number | null;
    className: string;
    avatar: string | null;
    campaignId: string;
    campaignName: string;
}

export interface ProfileSummary {
    campaigns: number;
    characters: number;
    recentCampaigns: ProfileCampaign[];
    recentCharacters: ProfileCharacter[];
}
