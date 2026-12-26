import { campaignGet, campaignPut } from '@/lib/api/client';
import type {
    UnitProfileResponse,
    UnitProfileUpdate,
} from '@/types/content/unit-profile';

export const getUnitProfile = (campaignId: string, unitId: string) =>
    campaignGet<UnitProfileResponse>(campaignId, `/units/${unitId}/profile`, {
        cache: 'no-store',
    });

export const saveUnitProfile = (
    campaignId: string,
    unitId: string,
    data: UnitProfileUpdate
) =>
    campaignPut<UnitProfileResponse>(
        campaignId,
        `/units/${unitId}/profile`,
        data
    );
