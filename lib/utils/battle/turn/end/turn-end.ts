import { CombatStatus } from '@/lib/constants/battle';
import {
    idleTurnIndex,
    isActive,
    sitsOutTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    getsTurns,
    passCasterTurn,
    tickCasterClocks,
} from '@/lib/utils/battle/turn/caster-clock';
import { skippedTurnAt } from '@/lib/utils/battle/turn/end/skipped-turn';
import { rngOf } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function processEndOfTurn(
    currentTurnIndex: number,
    initiativeOrder: BattleParticipant[],
    currentRound: number,
    skipped: { rules: Ruleset; rng?: () => number }
): {
    nextTurnIndex: number;
    nextRound: number;
    participants?: BattleParticipant[];
    messages?: LogLine[];
    sitOuts: BattleParticipant[];
} {
    const current = initiativeOrder[currentTurnIndex]?.basicInfo.id ?? '';

    // a turn skipped or lost to 0 hit points ends here; a turn already ended has nothing left armed
    const ended = tickCasterClocks(initiativeOrder, current, 'turnEnd');

    let order = ended.participants;

    const messages: LogLine[] = [...ended.messages];

    let nextTurnIndex = currentTurnIndex;

    let nextRound = currentRound;

    let attempts = 0;

    const sitOuts: BattleParticipant[] = [];

    const maxAttempts = initiativeOrder.length;

    do {
        nextTurnIndex += 1;
        attempts += 1;

        if (nextTurnIndex >= initiativeOrder.length) {
            nextTurnIndex = 0;
            nextRound += 1;
        }

        const rolled =
            nextRound === currentRound
                ? skippedTurnAt(order, nextTurnIndex, {
                      rules: skipped.rules,
                      rng: rngOf(skipped),
                      round: nextRound,
                  })
                : null;

        if (rolled) {
            order = rolled.participants;
            messages.push(...rolled.messages);
        }

        const nextParticipant = order[nextTurnIndex];

        if (
            nextParticipant &&
            nextParticipant.combatStats.status !== CombatStatus.DEAD &&
            nextParticipant.combatStats.status !== CombatStatus.UNCONSCIOUS &&
            !sitsOutTurn(nextParticipant, nextRound)
        ) {
            break;
        }

        if (nextParticipant && isActive(nextParticipant))
            sitOuts.push(nextParticipant);

        if (nextParticipant && getsTurns(nextParticipant)) {
            const passed = passCasterTurn(order, nextParticipant.basicInfo.id);

            order = passed.participants;
            messages.push(...passed.messages);
        }

        if (attempts >= maxAttempts) {
            if (initiativeOrder.some(isActive))
                nextTurnIndex = idleTurnIndex(initiativeOrder);

            break;
        }
    } while (true);

    return {
        nextTurnIndex,
        nextRound,
        sitOuts,
        // a line may come with nobody changed
        ...((messages.length > 0 ||
            order.some((p, i) => p !== initiativeOrder[i])) && {
            participants: order,
            messages,
        }),
    };
}
