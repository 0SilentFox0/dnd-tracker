import { type Entry, type Roll, rollEntry } from './roll-entry';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { controls } from '@/lib/utils/battle/common/control';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { sceneStatePatch } from '@/lib/utils/battle/scene-state';
import {
    BattleAccessError,
    battleActionToEvent,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

const entryKey = (participantId: string, checkId: string) =>
    `${participantId} ${checkId}`;

/** The entry a roll answers; undefined when an earlier roll of this request downed the roller */
function entryOf(
    ctx: BattleMutationContext,
    participants: BattleParticipant[],
    { participantId, checkId }: Roll,
    openAtStart: ReadonlySet<string>
): Entry | undefined {
    const roller = participants.find((p) => p.basicInfo.id === participantId);

    const check = roller && openChecksOf(roller).find((c) => c.id === checkId);

    if (
        !roller ||
        (!check && !openAtStart.has(entryKey(participantId, checkId)))
    )
        throw new BattleRuleError('action_rejected', API_ERRORS.CHECK_STALE);

    if (!controls(ctx, roller))
        throw new BattleAccessError(403, API_ERRORS.CHECK_FORBIDDEN);

    return check;
}

export const createCheckRollMutation =
    (deps: SummonDeps) => (ctx: BattleMutationContext, data: CheckRollInput) =>
        checkRolls(ctx, data, deps);

async function checkRolls(
    ctx: BattleMutationContext,
    { rolls }: CheckRollInput,
    deps: SummonDeps
): Promise<MutationResult> {
    const rng = rngOf(ctx);

    let participants = ctx.participants;

    let sceneState = ctx.scene.sceneState;

    const messages: LogLine[] = [];

    const summons: SummonRequest[] = [];

    const actions: BattleAction[] = [];

    const openAtStart = new Set(
        ctx.participants.flatMap((p) =>
            openChecksOf(p).map((c) => entryKey(p.basicInfo.id, c.id))
        )
    );

    for (const roll of rolls) {
        const entry = entryOf(ctx, participants, roll, openAtStart);

        if (!entry) continue;

        const result = rollEntry(entry, roll, participants, {
            round: ctx.scene.round,
            rng,
            rules: ctx.meta.rules,
            map: ctx.meta.map,
            battleId: ctx.scene.id,
            sceneState,
        });

        participants = result.participants;
        sceneState = result.sceneState ?? sceneState;
        messages.push(...result.messages);
        summons.push(...result.summons);
        actions.push(...result.actions);
    }

    const summoned = await applyAbilitySummons(summons, participants, {
        campaignId: ctx.scene.campaignId,
        battleId: ctx.scene.id,
        rng,
        rules: ctx.meta.rules,
        deps,
    });

    messages.push(...summoned.messages);

    const patch = sceneStatePatch(ctx.scene.sceneState, sceneState);

    return {
        participants: summoned.order,
        pending: ctx.pending,
        events: [
            ...(messages.length
                ? [systemEvent(ctx.scene.round, lineText(messages, ' | '))]
                : []),
            ...actions.map(battleActionToEvent),
        ],
        ...(Object.keys(patch).length > 0 && { scene: patch }),
    };
}
