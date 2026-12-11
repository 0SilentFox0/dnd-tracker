import { findFlags } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleParticipant } from '@/types/battle';

export interface CastSource {
    level: number;
    granted: boolean;
}

/** `noSpellcasting` with `allowOwnUpToLevel` leaves the caster's own spells of that level or lower; granted ones (items, scrolls, abilities) stay banned. */
export function castBanned(
    caster: BattleParticipant,
    participants: BattleParticipant[],
    cast?: CastSource
): boolean {
    return findFlags(
        withSelf(participants, caster),
        caster.basicInfo.id,
        'noSpellcasting'
    ).some(
        (f) =>
            f.allowOwnUpToLevel === undefined ||
            (!!cast && (cast.granted || cast.level > f.allowOwnUpToLevel))
    );
}

export function assertMayCast(
    caster: BattleParticipant,
    participants: BattleParticipant[],
    cast?: CastSource
): void {
    if (castBanned(caster, participants, cast))
        throw new BattleRuleError('action_rejected', REJECT.cannotCast, {
            name: caster.basicInfo.name,
        });
}
