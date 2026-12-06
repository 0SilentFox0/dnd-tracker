import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { BattleRuleError } from '@/lib/utils/battle/store/errors';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

/** Throws when the system refuses a hostile target; returns the log of a failed gate test (nothing is spent), else undefined */
export function targetGate(args: {
    participants: readonly BattleParticipant[];
    actorId: string;
    targetIds: readonly string[];
    rules: Ruleset;
    map?: BattleMapConfig | null;
    rng: Rng;
}): LogLine[] | undefined {
    const { participants, actorId, rules, map, rng } = args;

    const check = ruleSystemOf(rules).magic.targetable;

    const attacker = findParticipant([...participants], actorId);

    if (!check || !attacker) return undefined;

    for (const id of new Set(args.targetIds)) {
        const target = findParticipant([...participants], id);

        if (!target || id === actorId || !isHostile(map, attacker, target))
            continue;

        const res = check({ attacker, target, participants, rules, map, rng });

        if (res.ok) continue;

        if ('refuse' in res)
            throw new BattleRuleError('invalid_target', res.refuse);

        return res.blocked;
    }

    return undefined;
}
