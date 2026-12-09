import type { BattleParticipant } from '@/types/battle';

type Link = true | string | undefined;

export const linkedConditionId = (
    target: BattleParticipant,
    abilityKey: string,
    ownerId: string,
    condition?: string
) =>
    target.battleData.activeEffects.find(
        (e) =>
            e.type === 'condition' &&
            e.abilityKey?.startsWith(`${abilityKey}#`) &&
            e.source?.participantId === ownerId &&
            (!condition || e.effects.some((m) => m.type === condition))
    )?.id;

/** `undefined` = no link requested, `null` = requested but no anchor on the target. */
export const linkAnchor = (
    link: Link,
    target: BattleParticipant,
    abilityKey: string,
    ownerId: string
): string | null | undefined =>
    link === undefined
        ? undefined
        : (linkedConditionId(
              target,
              abilityKey,
              ownerId,
              typeof link === 'string' ? link : undefined
          ) ?? null);
