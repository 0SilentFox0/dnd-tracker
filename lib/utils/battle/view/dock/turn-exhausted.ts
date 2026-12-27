import { canCastBonusSpell } from './hero';

import { actionsOf } from '@/lib/utils/battle/actions/access';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
import { canPay } from '@/lib/utils/battle/economy/access';
import { remainingMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import { readyAbilities } from '@/lib/utils/battle/participant/ability-block';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

type BonusSpell = Parameters<typeof canCastBonusSpell>[1][number];

export function turnExhausted(
    p: BattleParticipant,
    bonusSpells: BonusSpell[],
    rules: Ruleset,
    {
        canReturn = false,
        coreActions = false,
        bonusAction = true,
        round = 0,
        movementLeft = null,
    }: {
        canReturn?: boolean;
        coreActions?: boolean;
        bonusAction?: boolean;
        round?: number;
        movementLeft?: number | null;
    } = {}
): boolean {
    const bonusLeft =
        bonusAction && readyAbilities(p, 'bonusAction', round, rules).length > 0;

    return (
        !canPay(p, { kind: 'main' }, rules) &&
        !canAttackFromPool(p) &&
        !readyAbilities(p, 'action', round, rules).length &&
        !bonusLeft &&
        !(bonusAction && canSecondaryAttack(p, rules)) &&
        !(bonusAction && canCastBonusSpell(p, bonusSpells, rules)) &&
        !canReturn &&
        !(
            !!p.battleData.position &&
            (movementLeft ?? remainingMovement(p, rules)) >= 1 - MOVE_EPS
        ) &&
        !(coreActions && actionsOf(rules).canStandUp(p, rules))
    );
}
