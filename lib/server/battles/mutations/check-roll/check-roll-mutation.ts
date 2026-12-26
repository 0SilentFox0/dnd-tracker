import { API_ERRORS } from '@/lib/constants/api-errors';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import { loadSummonPool } from '@/lib/server/battles/summon-pool';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { ContentError } from '@/lib/utils/api/content-error';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { resolveCheck } from '@/lib/utils/battle/checks/resolve';
import { controls } from '@/lib/utils/battle/common/control';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { diceSlots, rollDiceList } from '@/lib/utils/common/dice';
import { rngOf } from '@/lib/utils/common/rng';
import type { LogLine } from '@/types/text';

type Roll = CheckRollInput['rolls'][number];

function rollsOf(
    dice: string,
    given: Roll['dice'],
    rng: () => number
): number[] {
    if (given === 'auto') return rollDiceList(dice, rng);

    const slots = diceSlots(dice);

    if (
        given.length !== slots.length ||
        given.some((value, i) => value > slots[i])
    )
        throw new ContentError(API_ERRORS.CHECK_DICE_INVALID, 400);

    return given;
}

const defaultDeps: SummonDeps = { loadPool: loadSummonPool };

export async function checkRollMutation(
    ctx: BattleMutationContext,
    { rolls }: CheckRollInput,
    deps: SummonDeps = defaultDeps
): Promise<MutationResult> {
    const rng = rngOf(ctx);

    let participants = ctx.participants;

    const messages: LogLine[] = [];

    const summons: SummonRequest[] = [];

    const entryKey = (participantId: string, checkId: string) =>
        `${participantId} ${checkId}`;

    const openAtStart = new Set(
        ctx.participants.flatMap((p) =>
            openChecksOf(p).map((c) => entryKey(p.basicInfo.id, c.id))
        )
    );

    for (const { participantId, checkId, dice } of rolls) {
        const roller = participants.find(
            (p) => p.basicInfo.id === participantId
        );

        const check =
            roller && openChecksOf(roller).find((c) => c.id === checkId);

        if (
            !roller ||
            (!check && !openAtStart.has(entryKey(participantId, checkId)))
        )
            throw new BattleRuleError('action_rejected', API_ERRORS.CHECK_STALE);

        if (!controls(ctx, roller))
            throw new BattleAccessError(403, API_ERRORS.CHECK_FORBIDDEN);

        // an earlier roll of this request downed the roller
        if (!check) continue;

        const result = resolveCheck(
            participants,
            participantId,
            checkId,
            rollsOf(check.dice, dice, rng),
            {
                round: ctx.scene.round,
                rng,
                rules: ctx.meta.rules,
                map: ctx.meta.map,
            },
            { auto: dice === 'auto' }
        );

        participants = result.participants;
        messages.push(...result.messages);
        summons.push(...result.summons);
    }

    const summoned = await applyAbilitySummons(summons, participants, {
        campaignId: ctx.scene.campaignId,
        battleId: ctx.scene.id,
        rng,
        rules: ctx.meta.rules,
        deps,
    });

    messages.push(...summoned.messages);

    return {
        participants: summoned.order,
        pending: ctx.pending,
        events: messages.length
            ? [systemEvent(ctx.scene.round, lineText(messages, ' | '))]
            : [],
    };
}
