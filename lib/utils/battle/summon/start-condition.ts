import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import type { ConditionKey } from '@/lib/utils/battle/conditions/set';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

/** Unknown keys are skipped, not thrown */
export function applyStartCondition(
    ps: BattleParticipant[],
    id: string,
    start: NonNullable<SummonRequest['startCondition']>,
    opts: { round: number; rules: Ruleset; rng: () => number }
): BattleParticipant[] {
    if (!findParticipant(ps, id)) return ps;

    const system = ruleSystemOf(opts.rules);

    const { key, source, sourceName } = start;

    if (system.conditions?.catalog.some((c) => c.key === key))
        return system.conditions.apply(ps, id, {
            key,
            round: opts.round,
            source,
            sourceName,
            rules: opts.rules,
            rng: opts.rng,
        }).participants;

    if (!system.conditionSet.keys.includes(key)) return ps;

    return system.conditionSet.apply(ps, id, {
        key: key as ConditionKey,
        rounds: 0,
        permanent: true,
        source,
        sourceName,
        timedKey: `summon-start:${key}`,
        round: opts.round,
        rules: opts.rules,
        rng: opts.rng,
    }).participants;
}
