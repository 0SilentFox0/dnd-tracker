import { campaignPut, systemPath } from '@/lib/api/systems-kit';
import type { ChoicesBody } from '@/systems/d20/types/choices';
import type { Character } from '@/types/characters';

export const putCharacterChoices = (
    campaignId: string,
    characterId: string,
    body: ChoicesBody
) =>
    campaignPut<Character>(
        campaignId,
        systemPath.character(characterId, 'choices'),
        body
    );
