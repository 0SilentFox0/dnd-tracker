import { markSwapUsed, swapUsed } from './swap-state';

import {
    findFlags,
    hasCondition,
    isActive,
    type Ruleset,
    turnUntouched,
} from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export type SwapRefusal =
    | 'notAllowed'
    | 'notAlly'
    | 'round'
    | 'acted'
    | 'incapacitated'
    | 'used';

export interface SwapInput {
    participants: BattleParticipant[];
    actorId: string;
    allyId: string;
    round: number;
    turnIndex: number;
    rules: Ruleset;
}

export type SwapResult =
    | {
          ok: true;
          order: string[];
          participants: BattleParticipant[];
      }
    | { ok: false; reason: SwapRefusal };

const idOf = (p: BattleParticipant) => p.basicInfo.id;

const spentTurn = (p: BattleParticipant, rules: Ruleset): boolean =>
    !turnUntouched(p, rules) || (p.battleData.movementUsed ?? 0) > 0;

const hasActed = (
    p: BattleParticipant,
    index: number,
    { turnIndex, rules }: SwapInput
) => index < turnIndex || (index === turnIndex && spentTurn(p, rules));

const sitsOut = (p: BattleParticipant) =>
    !isActive(p) || hasCondition(p, 'incapacitated');

/** Rules that depend only on the table state, so a viewer who cannot read the actor's abilities can still check them */
export function swapSituation(input: SwapInput): SwapRefusal | null {
    const { participants, actorId, allyId, round } = input;

    const actorIndex = participants.findIndex((p) => idOf(p) === actorId);

    const allyIndex = participants.findIndex((p) => idOf(p) === allyId);

    const actor = participants[actorIndex];

    const ally = participants[allyIndex];

    if (
        !actor ||
        !ally ||
        actorId === allyId ||
        ally.basicInfo.side !== actor.basicInfo.side
    )
        return 'notAlly';

    if (round !== 1) return 'round';

    if (
        hasActed(actor, actorIndex, input) ||
        hasActed(ally, allyIndex, input)
    )
        return 'acted';

    return sitsOut(actor) || sitsOut(ally) ? 'incapacitated' : null;
}

/** First rule the swap breaks */
export function swapRefusal(input: SwapInput): SwapRefusal | null {
    const { participants, actorId } = input;

    const actor = participants.find((p) => idOf(p) === actorId);

    if (
        !actor ||
        findFlags(participants, actorId, 'initiativeSwap').length === 0
    )
        return 'notAllowed';

    return swapSituation(input) ?? (swapUsed(actor) ? 'used' : null);
}

export function swapInitiative(input: SwapInput): SwapResult {
    const reason = swapRefusal(input);

    if (reason) return { ok: false, reason };

    const { participants, actorId, allyId } = input;

    const actorIndex = participants.findIndex((p) => idOf(p) === actorId);

    const allyIndex = participants.findIndex((p) => idOf(p) === allyId);

    const actor = participants[actorIndex];

    const ally = participants[allyIndex];

    const next = [...participants];

    next[actorIndex] = {
        ...ally,
        abilities: {
            ...ally.abilities,
            initiative: actor.abilities.initiative,
        },
    };

    next[allyIndex] = markSwapUsed({
        ...actor,
        abilities: {
            ...actor.abilities,
            initiative: ally.abilities.initiative,
        },
    });

    return { ok: true, order: next.map(idOf), participants: next };
}
