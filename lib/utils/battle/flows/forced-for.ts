import { type ForcedMode, forcedModeOf } from './attack-flow';

import { predictAttack } from '@/lib/utils/battle/attack/bonus';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface AttackContext {
    order: BattleParticipant[];
    round: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

export function forcedFor(
    attacker: BattleParticipant,
    target: BattleParticipant,
    attack: BattleAttack,
    ctx: AttackContext,
    opts: { inspiration?: boolean } = {}
): ForcedMode | undefined {
    if (!ruleSystemOf(ctx.rules).combat.secondDie) return undefined;

    return forcedModeOf(
        predictAttack(attacker, target, attack, ctx.order, {
            ...opts,
            round: ctx.round,
            map: ctx.map,
            rules: ctx.rules,
        })
    );
}
