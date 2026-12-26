import { campaignGet, campaignPut } from '@/lib/api/client';
import type {
    SpellProfileResponse,
    SpellProfileUpdate,
} from '@/types/content/spell-profile';

export const getSpellProfile = (campaignId: string, spellId: string) =>
    campaignGet<SpellProfileResponse>(campaignId, `/spells/${spellId}/profile`, {
        cache: 'no-store',
    });

export const saveSpellProfile = (
    campaignId: string,
    spellId: string,
    data: SpellProfileUpdate
) =>
    campaignPut<SpellProfileResponse>(
        campaignId,
        `/spells/${spellId}/profile`,
        data
    );
