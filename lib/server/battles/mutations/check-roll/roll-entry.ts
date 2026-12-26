import { answerCheckStrikes } from './check-strikes';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import type {
    StrikeBackRequest,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { ContentError } from '@/lib/utils/api/content-error';
import type { EnteredStrike } from '@/lib/utils/battle/attack/server-attack';
import { resolveCheck } from '@/lib/utils/battle/checks/resolve';
import {
    resolveStrike,
    type StrikeResolution,
    type StrikeRunContext,
} from '@/lib/utils/battle/checks/resolve-strike';
import { diceSlots, rollDiceList } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck, PendingEntry } from '@/types/battle/checks';
import type { LogLine } from '@/types/text';

export type Roll = CheckRollInput['rolls'][number];

export type Entry = PendingEntry;

export type RollResult = StrikeResolution & {
    messages: LogLine[];
    summons: SummonRequest[];
};

const invalidDice = () =>
    new ContentError(API_ERRORS.CHECK_DICE_INVALID, 400);

function rollsOf(
    dice: string,
    given: Roll['dice'],
    rng: () => number
): number[] {
    if (given === 'auto') return rollDiceList(dice, rng);

    const slots = diceSlots(dice);

    if (
        !Array.isArray(given) ||
        given.length !== slots.length ||
        given.some((value, i) => value > slots[i])
    )
        throw invalidDice();

    return given;
}

function enteredOf(
    given: Roll['dice'],
    ctx: StrikeRunContext
): EnteredStrike | undefined {
    if (given === 'auto') return undefined;

    if (Array.isArray(given)) throw invalidDice();

    const { manualRoll, roll, damageRolls } = given.strike;

    const { dice: sides, judge } = ruleSystemOf(ctx.rules).combat;

    // a base that judges rolls its own strike dice
    if (judge === 'server') throw invalidDice();

    if (
        [manualRoll, roll?.advantage, roll?.disadvantage].some(
            (v) => v !== undefined && v > sides
        )
    )
        throw invalidDice();

    return { manualRoll, roll, damageRolls };
}

function rollCheckEntry(
    check: PendingCheck,
    { participantId, checkId, dice }: Roll,
    participants: BattleParticipant[],
    ctx: StrikeRunContext
): RollResult {
    const requests: StrikeBackRequest[] = [];

    const result = resolveCheck(
        participants,
        participantId,
        checkId,
        rollsOf(check.dice, dice, ctx.rng),
        { ...ctx, onStrikeBack: (r) => requests.push(r) },
        { auto: dice === 'auto' }
    );

    return {
        ...answerCheckStrikes(result.participants, check, requests, ctx),
        messages: result.messages,
        summons: result.summons,
    };
}

export function rollEntry(
    entry: Entry,
    roll: Roll,
    participants: BattleParticipant[],
    ctx: StrikeRunContext
): RollResult {
    if (entry.kind !== 'strike')
        return rollCheckEntry(entry, roll, participants, ctx);

    return {
        ...resolveStrike(participants, entry, enteredOf(roll.dice, ctx), ctx),
        messages: [],
        summons: [],
    };
}
