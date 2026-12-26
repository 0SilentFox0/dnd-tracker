import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { runTurnHooks } from '@/lib/utils/battle/turn/hooks';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface JoinTriggersResult {
    participants: BattleParticipant[];
    messages: LogLine[];
    joinTests: { lines: LogLine[]; targets: BattleAction['targets'] };
}

interface PsychologyCtx {
    round: number;
    rng: Rng;
    rules: Ruleset;
    map?: BattleMapConfig | null;
}

export function runJoinTests(
    participants: BattleParticipant[],
    ctx: PsychologyCtx,
    newcomerIds?: readonly string[]
): {
    participants: BattleParticipant[];
    joinTests: JoinTriggersResult['joinTests'];
} {
    const hooks = ruleSystemOf(ctx.rules).combat.turn?.onJoin;

    if (!hooks) return { participants, joinTests: { lines: [], targets: [] } };

    const tested = runTurnHooks(hooks, {
        participants,
        round: ctx.round,
        rng: ctx.rng,
        rules: ctx.rules,
        map: ctx.map,
        newcomerIds,
    });

    const targets = (tested.testerIds ?? []).flatMap((id) => {
        const p = tested.participants.find((x) => x.basicInfo.id === id);

        return p
            ? [{ participantId: id, participantName: p.basicInfo.name }]
            : [];
    });

    return {
        participants: tested.participants,
        joinTests: { lines: tested.messages, targets },
    };
}

export function runJoinTriggers(
    order: BattleParticipant[],
    ctx: {
        round: number;
        rng: Rng;
        map: BattleMapConfig | null | undefined;
        rules: Ruleset;
    },
    newcomerIds?: readonly string[]
): JoinTriggersResult {
    const joined = runAbilities(
        order,
        {
            type: 'battleStart',
            ...(newcomerIds && { newcomerIds: [...newcomerIds] }),
        },
        ctx
    );

    return {
        ...runJoinTests(joined.participants, ctx, newcomerIds),
        messages: joined.messages,
    };
}
