import { editionOf } from '../edition';
import { wfrpState, withWfrpState } from '../state';
import { isPainless } from '../traits/creature';
import { mayFrenzy } from '../traits/frenzy';
import { hasTalent } from '../traits/talents';
import { hasMomentum } from './momentum';

import {
    movementBudget,
    replaceParticipant,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';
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

/** Penance Bearer with a Frenzy of their own falls into it at the first wound, no test */
export const wfrpFlagellantFrenzy: DamagedHook = (ctx, result) => {
    const p = result.participant;

    if (
        ctx.amount <= 0 ||
        p.combatStats.currentHp <= 0 ||
        wfrpState(p).frenzy ||
        !hasTalent(p, 'flagellant') ||
        !mayFrenzy(p) ||
        editionOf(ctx.rules).psychologyModel !== 'extended'
    )
        return result;

    const frenzied = withWfrpState(p, { frenzy: true, fear: undefined });

    return {
        ...result,
        participant: frenzied,
        participants: replaceParticipant(result.participants, frenzied),
        messages: [
            ...result.messages,
            textRef('battleWfrp.log.flagellantFrenzy', {
                name: p.basicInfo.name,
            }),
        ],
    };
};
