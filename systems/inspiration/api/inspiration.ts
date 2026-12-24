import { campaignPost, systemPath } from '@/lib/api/systems-kit';

export const postInspiration = (
    campaignId: string,
    characterId: string,
    value: boolean
) =>
    campaignPost<{ inspiration: boolean }>(
        campaignId,
        systemPath.character(characterId, 'inspiration.set'),
        { value }
    );
