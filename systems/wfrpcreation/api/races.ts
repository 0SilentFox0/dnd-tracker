import { campaignGet, campaignPut, systemPath } from '@/lib/api/systems-kit';
import type { SpeciesProfile } from '@/systems/wfrp/rules/public';

export interface RaceProfileItem {
    raceId: string;
    profile: SpeciesProfile;
}

export const getRaceProfiles = async (campaignId: string) =>
    (
        await campaignGet<{ profiles: RaceProfileItem[] }>(
            campaignId,
            systemPath.campaign('race-profiles')
        )
    ).profiles;

export const saveRaceProfile = (
    campaignId: string,
    raceId: string,
    profile: SpeciesProfile & { _base?: Record<string, string> }
) =>
    campaignPut<RaceProfileItem>(
        campaignId,
        `${systemPath.campaign('race-profile')}?${new URLSearchParams({ raceId })}`,
        profile
    );
