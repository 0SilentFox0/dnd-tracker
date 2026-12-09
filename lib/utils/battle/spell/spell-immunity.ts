import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { saveImmunityKey } from '@/lib/utils/battle/spell/save-immunity';
import type { BattleParticipant } from '@/types/battle';

export function participantImmuneToSpell(
    participant: BattleParticipant,
    spellId: string,
    participants: BattleParticipant[] = [participant],
    extra?: StaticEffect[],
    casterId?: string,
    level?: number
): boolean {
    if (
        casterId &&
        participant.battleData.activeEffects.some(
            (e) => e.abilityKey === saveImmunityKey(spellId, casterId)
        )
    )
        return true;

    return findFlags(
        withSelf(participants, participant),
        participant.basicInfo.id,
        'spellImmunity',
        extra
    ).some(
        (f) =>
            (!f.spellIds || f.spellIds.includes(spellId)) &&
            (f.maxLevel === undefined ||
                (level !== undefined && level <= f.maxLevel))
    );
}
