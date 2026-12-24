import { isPainless } from '../traits/creature';
import { hasTalent } from '../traits/talents';
import { hasMomentum } from './momentum';

import { movementBudget, type Ruleset } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** Flee!: a successful Disengage is followed by one more Move */
export function withBoltExtraMove(
    p: BattleParticipant,
    rules: Ruleset
): BattleParticipant {
    if (!hasTalent(p, 'flee')) return p;

    const base = movementBudget(
        { ...p, battleData: { ...p.battleData, extraMovement: 0 } },
        rules
    );

    return {
        ...p,
        battleData: {
            ...p.battleData,
            extraMovement: (p.battleData.extraMovement ?? 0) + base,
        },
    };
}

/** Feint: holding Momentum while the foe does not, the attacker makes the foe defend with Intuition */
export const canFeint = (
    attacker: BattleParticipant,
    target: BattleParticipant
): boolean =>
    hasTalent(attacker, 'feint') &&
    hasMomentum(attacker) &&
    !hasMomentum(target);

/** Penance Bearer shrugs off the penalties of Critical Wounds like a Painless creature */
export const shrugsOffCritPenalties = (p: BattleParticipant): boolean =>
    isPainless(p) || hasTalent(p, 'flagellant');
