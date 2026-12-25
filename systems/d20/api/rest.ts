import { campaignPost, systemPath } from '@/lib/api/systems-kit';
import type { CharacterResources } from '@/types/character-state';
import type { HitDieResult } from '@/types/sheet-rolls';

export const postArcaneRecovery = (
    campaignId: string,
    characterId: string,
    picks: Record<string, number>
) =>
    campaignPost<{ resources: CharacterResources }>(
        campaignId,
        systemPath.character(characterId, 'arcane-recovery'),
        { picks }
    );

export const postHitDie = (
    campaignId: string,
    characterId: string,
    classId: string
) =>
    campaignPost<HitDieResult>(
        campaignId,
        systemPath.character(characterId, 'hit-dice'),
        { classId }
    );
