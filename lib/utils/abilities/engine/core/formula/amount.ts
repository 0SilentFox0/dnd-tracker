import { formulaContext, resolveFlat } from './flat';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import type { Amount } from '@/lib/utils/abilities/schema';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import { clamp } from '@/lib/utils/common/clamp';
import { diceMax, expandDice, rollDice } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export { FORMULA_VARIABLES, resolveFlat } from './flat';

function percentBase(
    of: 'eventDamage' | 'maxHp' | 'ownerAttack',
    input: {
        owner: BattleParticipant;
        target?: BattleParticipant;
        eventDamage?: number;
        participants?: BattleParticipant[];
        rules: Pick<Ruleset, 'system'>;
    }
): number {
    if (of === 'eventDamage') return input.eventDamage ?? 0;

    if (of === 'maxHp') return (input.target ?? input.owner).combatStats.maxHp;

    const attack = input.owner.battleData.attacks?.[0];

    return attack
        ? averageAttackDamage(
              input.owner,
              attack,
              input.rules,
              input.participants ?? [input.owner]
          ).total
        : 0;
}

export function resolveAmount(
    amount: Amount,
    input: {
        owner: BattleParticipant;
        target?: BattleParticipant;
        eventDamage?: number;
        spellRoll?: number;
        maximize?: boolean;
        rng: Rng;
        participants?: BattleParticipant[];
        rules: Pick<Ruleset, 'system'>;
    }
): number {
    if (typeof amount === 'number') return amount;

    if (typeof amount === 'string')
        return input.maximize
            ? diceMax(amount)
            : rollDice(amount, input.rng);

    if ('scale' in amount) return 0;

    if ('formula' in amount)
        return Math.max(
            0,
            Math.floor(
                evaluateFormula(
                    expandDice(
                        amount.formula,
                        input.maximize ? 'max' : input.rng
                    ),
                    formulaContext(
                        input.owner,
                        input.participants,
                        amount.formula
                    )
                )
            )
        );

    if ('spellRoll' in amount) {
        const percent =
            typeof amount.spellRoll === 'number'
                ? amount.spellRoll
                : clamp(
                      resolveFlat(
                          amount.spellRoll,
                          input.owner,
                          input.participants
                      ),
                      0,
                      500
                  );

        return Math.floor(((input.spellRoll ?? 0) * percent) / 100);
    }

    const base = percentBase(amount.percentOf, input);

    return Math.floor((base * amount.value) / 100);
}
