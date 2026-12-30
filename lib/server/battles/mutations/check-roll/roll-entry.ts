import { answerCheckStrikes } from './check-strikes';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import {
    findParticipant,
    resolvedAbilitiesOf,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type {
    StrikeBackRequest,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { newCheckId } from '@/lib/utils/abilities/registry/effects/check';
import type { AnyEffect } from '@/lib/utils/abilities/schema';
import { checkBranches } from '@/lib/utils/abilities/schema/effects/nested-effects';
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
import type {
    LastCheck,
    PendingCheck,
    PendingEntry,
} from '@/types/battle/checks';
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

const givesOrTakesTurn = (effect: AnyEffect) =>
    effect.kind === 'extraTurn' ||
    (effect.kind === 'forcedAction' && effect.action === 'halt');

/** The record of a one-die roll that could give or take a turn, `outcome` being what did happen */
function lastCheckOf(
    check: PendingCheck,
    rolls: readonly number[],
    before: BattleParticipant[],
    after: BattleParticipant[],
    rollerId: string
): LastCheck | undefined {
    const slots = diceSlots(check.dice);

    const owner = findParticipant(before, check.ownerId);

    const ability =
        (owner &&
            resolvedAbilitiesOf(owner).find(
                (a) => a.key === check.abilityKey
            )) ??
        check.fallback;

    const effect = ability?.effects[check.effectIndex] as AnyEffect | undefined;

    if (
        slots.length !== 1 ||
        effect?.kind !== 'check' ||
        !checkBranches(effect)
            .flatMap((b) => b.effects)
            .some(givesOrTakesTurn)
    )
        return undefined;

    const was = findParticipant(before, rollerId);

    const is = findParticipant(after, rollerId);

    const extra =
        is?.actionFlags.hasExtraTurn && !was?.actionFlags.hasExtraTurn;

    const halted =
        is?.battleData.forcedAction?.action === 'halt' &&
        was?.battleData.forcedAction?.action !== 'halt';

    return {
        id: newCheckId(),
        ...(check.scale && { scale: check.scale }),
        ...(check.veil && { veil: check.veil }),
        sides: slots[0],
        die: rolls[0],
        bonus: check.bonus,
        atLeast: check.atLeast,
        outcome: extra ? 'extraTurn' : halted ? 'halt' : 'none',
    };
}

function rollCheckEntry(
    check: PendingCheck,
    { participantId, checkId, dice }: Roll,
    participants: BattleParticipant[],
    ctx: StrikeRunContext
): RollResult {
    const requests: StrikeBackRequest[] = [];

    const rolls = rollsOf(check.dice, dice, ctx.rng);

    const result = resolveCheck(
        participants,
        participantId,
        checkId,
        rolls,
        { ...ctx, onStrikeBack: (r) => requests.push(r) },
        { auto: dice === 'auto' }
    );

    const last = lastCheckOf(
        check,
        rolls,
        participants,
        result.participants,
        participantId
    );

    const rolled = last
        ? updateParticipant(result.participants, participantId, (p) => ({
              ...p,
              battleData: { ...p.battleData, lastCheck: last },
          }))
        : result.participants;

    return {
        ...answerCheckStrikes(rolled, check, requests, ctx),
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
