import type { BattleParticipant } from '@/types/battle';

export const linkedConditionId = (
    target: BattleParticipant,
    abilityKey: string,
    ownerId: string
) =>
    target.battleData.activeEffects.find(
        (e) =>
            e.type === 'condition' &&
            e.abilityKey?.startsWith(`${abilityKey}#`) &&
            e.source?.participantId === ownerId
    )?.id;
