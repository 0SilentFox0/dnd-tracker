import { PERMANENT_ROUNDS } from '@/lib/utils/battle/conditions/set';
import { addActiveEffect } from '@/lib/utils/battle/turn/effects';
import type { BattleParticipant } from '@/types/battle';

export const SAVE_IMMUNITY_PREFIX = 'core:save-immunity:';

export const saveImmunityKey = (spellId: string, casterId: string) =>
    `${SAVE_IMMUNITY_PREFIX}${spellId}:${casterId}`;

export function withSaveImmunity(
    target: BattleParticipant,
    input: {
        spellId: string;
        spellName: string;
        caster: BattleParticipant;
        rounds?: number;
        hours?: number;
        round: number;
    }
): BattleParticipant {
    const key = saveImmunityKey(input.spellId, input.caster.basicInfo.id);

    if (target.battleData.activeEffects.some((e) => e.abilityKey === key))
        return target;

    const permanent = input.rounds === undefined;

    return {
        ...target,
        battleData: {
            ...target.battleData,
            activeEffects: addActiveEffect(
                target,
                {
                    id: key,
                    name: input.spellName,
                    type: 'buff',
                    abilityKey: key,
                    duration: permanent
                        ? PERMANENT_ROUNDS
                        : (input.rounds ?? PERMANENT_ROUNDS),
                    effects: [],
                    source: {
                        participantId: input.caster.basicInfo.id,
                        name: input.caster.basicInfo.name,
                    },
                    ...(permanent
                        ? { permanent: true }
                        : { countdownAtTurnStart: true }),
                },
                input.round
            ),
        },
    };
}
