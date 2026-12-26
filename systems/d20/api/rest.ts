import { campaignPost, systemPath } from '@/lib/api/systems-kit';
import type { HitDieResult } from '@/types/characters/sheet-rolls';
import type { CharacterResources } from '@/types/characters/state';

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
