import type { AttackMode, RollOutcome } from './attack-flow';
import type { AttackContext } from './forced-for';

import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export interface RollInput {
    d20: number;
    second?: number;
    mode: AttackMode;
}

export function rollOutcomeOf(
    attacker: BattleParticipant,
    target: BattleParticipant,
    attack: BattleAttack,
    ctx: AttackContext,
    { d20, second, mode }: RollInput
): RollOutcome {
    const { predictRoll } = ruleSystemOf(ctx.rules).combat;

    if (!predictRoll)
        throw new Error(`No roll prediction for ${ctx.rules.system.key}`);

    return predictRoll({
        ...ctx,
        attacker,
        target,
        attack,
        roll: { die: d20, second, mode },
    });
}
