import { resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { targetHasTag } from '@/systems/wfrp/rules/traits/creature';
import { traitEffects } from '@/systems/wfrp/rules/traits/read';
import type { BattleParticipant } from '@/types/battle';

/** The target's `wfrpDenyAdvantage` bars attackers carrying one of its tags from gaining Advantage against it (p247) */
export const deniesAdvantage = (
    target: BattleParticipant,
    attacker: BattleParticipant
): boolean =>
    traitEffects(resolvedAbilitiesOf(target)).some(
        (e) =>
            e.kind === 'wfrpDenyAdvantage' &&
            e.attackerTags.some((t) => targetHasTag(attacker, t))
    );
