import { API_ERRORS } from '@/lib/constants/api-errors';
import type { CheckRollInput } from '@/lib/schemas/battles';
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
        throw new BattleAccessError(400, API_ERRORS.CHECK_DICE_INVALID);

    return given;
}

export function checkRollMutation(
    ctx: BattleMutationContext,
    { rolls }: CheckRollInput
): MutationResult {
    const rng = rngOf(ctx);

    let participants = ctx.participants;

    const messages: LogLine[] = [];

    for (const { participantId, checkId, dice } of rolls) {
        const roller = participants.find(
            (p) => p.basicInfo.id === participantId
        );

        const check =
            roller && openChecksOf(roller).find((c) => c.id === checkId);

        if (!roller || !check)
            throw new BattleRuleError('action_rejected', API_ERRORS.CHECK_STALE);

        if (!controls(ctx, roller))
            throw new BattleAccessError(403, API_ERRORS.CHECK_FORBIDDEN);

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
    }

    return {
        participants,
        pending: ctx.pending,
        events: messages.length
            ? [systemEvent(ctx.scene.round, lineText(messages, ' | '))]
            : [],
    };
}
