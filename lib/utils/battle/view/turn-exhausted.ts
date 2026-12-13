import { canCastBonusSpell, usableAbilities } from './hero';

import { actionsOf } from '@/lib/utils/battle/actions/access';
import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canOffHandAttack } from '@/lib/utils/battle/attack/off-hand';
import { remainingMovement } from '@/lib/utils/battle/grid/path';
import { MOVE_EPS } from '@/lib/utils/battle/grid/path-square';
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
        bonusAction &&
        !p.actionFlags.hasUsedBonusAction &&
        usableAbilities(p, 'bonusAction', round).length > 0;

    return (
        p.actionFlags.hasUsedAction &&
        !canAttackFromPool(p) &&
        !bonusLeft &&
        !(bonusAction && canOffHandAttack(p, rules)) &&
        !(bonusAction && canCastBonusSpell(p, bonusSpells)) &&
        !canReturn &&
        !(
            !!p.battleData.position &&
            (movementLeft ?? remainingMovement(p, rules)) >= 1 - MOVE_EPS
        ) &&
        !(coreActions && actionsOf(rules).canStandUp(p, rules))
    );
}
