import type { RuleSystemActions } from '@/lib/utils/rules/systems/types';
import { D20_REACH } from '@/systems/d20/rules/attack/ability';
import { pickMeleeAttack } from '@/systems/d20/rules/reactions/reaction';

export const meleeStrike: NonNullable<RuleSystemActions['meleeStrike']> = (
    p
) => {
    const attack = pickMeleeAttack(p);

    return (
        attack && {
            attack,
            reachCells: attack.reachCells || D20_REACH.meleeCells(p, attack),
        }
    );
};
