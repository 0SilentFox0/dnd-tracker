import {
    isAttackable,
    isTargetable,
} from '@/lib/utils/abilities/engine/core/participants';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import {
    flatEffects,
    isPerTarget,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function spellHeals(effects: readonly SpellEffect[] | undefined): boolean {
    const flat = flatEffects([...(effects ?? [])]);

    return (
        flat.some((e) => e.kind === 'heal' && isPerTarget(e)) &&
        !flat.some((e) => e.kind === 'dealDamage')
    );
}

/** Whom a spell that finds its targets itself may touch: a healing one also takes the caster's dying allies */
export const inReachOf =
    (
        caster: BattleParticipant,
        heals: boolean | undefined,
        map?: BattleMapConfig | null
    ) =>
    (p: BattleParticipant): boolean =>
        isTargetable(p) ||
        (!!heals && isAttackable(p) && !isHostile(map, caster, p));
