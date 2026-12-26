import { flySpeed } from './movement-modes';

import { EffectMarker } from '@/lib/constants/battle';
import { statWithModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function baseMovement(p: BattleParticipant, rules: Ruleset): number {
    if (hasEffectMarker(p, EffectMarker.IMMOBILIZED)) return 0;

    const speed = statWithModifiers(
        [p],
        p.basicInfo.id,
        'speed',
        Math.max(p.combatStats.speed, flySpeed(p))
    );

    return Math.max(0, Math.floor(speed / cellFeetOf(rules)));
}

export function movementBudget(p: BattleParticipant, rules: Ruleset): number {
    return baseMovement(p, rules) + (p.battleData.extraMovement ?? 0);
}

export function remainingMovement(
    p: BattleParticipant,
    rules: Ruleset
): number {
    return Math.max(
        0,
        movementBudget(p, rules) - (p.battleData.movementUsed ?? 0)
    );
}

export function moveBudget(
    {
        rules,
    }: { map: BattleMapConfig; dmUserId: string | null; rules: Ruleset },
    p: BattleParticipant
): number {
    return remainingMovement(p, rules);
}
