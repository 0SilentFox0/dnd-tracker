import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';

function invalid(
    message: string,
    params: Record<string, string | number>
): never {
    throw new BattleRuleError('invalid_dice', message, params);
}

/** Upper bound only: how many of the dice count is decided after the verdict (`runAttackPhase`) */
export function assertAttackRolls(
    slots: number[],
    body: { damageRolls: number[]; targetCount: number }
): void {
    const rolls = body.damageRolls;

    const max = slots.length * Math.max(1, body.targetCount) * 2;

    if (rolls.length > max)
        invalid(REJECT.tooManyRolls, { count: rolls.length, max });

    const sizes = slots.toSorted((a, b) => b - a);

    for (let from = 0; from < rolls.length; from += sizes.length) {
        const set = rolls.slice(from, from + sizes.length);

        set.sort((a, b) => b - a).forEach((roll, i) => {
            if (!Number.isInteger(roll) || roll < 1 || roll > sizes[i])
                invalid(REJECT.rollImpossible, {
                    roll,
                    formula: `d${sizes[i]}`,
                });
        });
    }
}

export function assertSpellRolls(
    expected: { count: number; sides: number },
    rolls: number[]
): void {
    if (rolls.length !== expected.count)
        invalid(REJECT.spellDiceCount, {
            expected: expected.count,
            got: rolls.length,
        });

    for (const roll of rolls) {
        if (!Number.isInteger(roll) || roll < 1 || roll > expected.sides)
            invalid(REJECT.rollImpossible, {
                roll,
                formula: `d${expected.sides}`,
            });
    }
}
