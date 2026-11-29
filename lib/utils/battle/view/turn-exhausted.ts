import { canCastBonusSpell } from './hero';

import { resolvedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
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
        gear = false,
    }: { canReturn?: boolean; coreActions?: boolean; gear?: boolean } = {}
): boolean {
    const bonusLeft =
        resolvedAbilitiesOf(p).some((a) => a.trigger.event === 'bonusAction') &&
        !p.actionFlags.hasUsedBonusAction;

    return (
        p.actionFlags.hasUsedAction &&
        !canAttackFromPool(p) &&
        !bonusLeft &&
        !canOffHandAttack(p, rules) &&
        !canCastBonusSpell(p, bonusSpells) &&
        !(gear && !p.actionFlags.hasUsedBonusAction) &&
        !canReturn &&
        !(!!p.battleData.position && remainingMovement(p, rules) >= 1 - MOVE_EPS) &&
        !(coreActions && actionsOf(rules).canStandUp(p, rules))
    );
}
