import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilityList } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { lineText } from '@/lib/utils/battle/log/lines';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation/types';
import { systemEvent } from '@/lib/utils/battle/store';
import type { Ruleset } from '@/lib/utils/rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export function endedGrants(
    before: BattleParticipant[],
    after: BattleParticipant[]
): Array<{ holderId: string; effect: ActiveEffect }> {
    return before.flatMap((p) => {
        const holderId = p.basicInfo.id;

        const now = findParticipant(after, holderId);

        if (!now || !isActive(now)) return [];

        const alive = new Set(now.battleData.activeEffects.map((e) => e.id));

        return p.battleData.activeEffects
            .filter(
                (e) =>
                    e.granted &&
                    !alive.has(e.id) &&
                    !now.battleData.activeEffects.some(
                        (o) =>
                            o.granted &&
                            o.granted.abilities.some((a) =>
                                e.granted?.abilities.some(
                                    (b) => b.key === a.key
                                )
                            )
                    )
            )
            .map((effect) => ({ holderId, effect }));
    });
}

export function withGrantExpiry(
    before: BattleParticipant[],
    result: MutationResult,
    ctx: {
        round: number;
        rules: Ruleset;
        rng: Rng;
        map?: BattleMapConfig | null;
        skip?: boolean;
    }
): MutationResult {
    if (ctx.skip) return result;

    let ps = result.participants;

    const events = [...result.events];

    for (const { holderId, effect } of endedGrants(before, ps)) {
        const abilities = (effect.granted?.abilities ?? []).filter(
            (a) => a.trigger.event === 'effectExpired'
        );

        if (abilities.length === 0) continue;

        const run = runAbilityList(
            ps,
            holderId,
            abilities,
            { type: 'effectExpired', actorId: holderId, effectId: effect.id },
            { round: ctx.round, rng: ctx.rng, rules: ctx.rules, map: ctx.map }
        );

        ps = run.participants;

        if (run.messages.length > 0)
            events.push(systemEvent(ctx.round, lineText(run.messages, '; ')));
    }

    return events.length === result.events.length && ps === result.participants
        ? result
        : { ...result, participants: ps, events };
}
