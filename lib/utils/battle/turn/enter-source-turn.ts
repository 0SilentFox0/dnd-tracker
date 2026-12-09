import { tickSourceDots } from './dot-tick';
import { processStartOfTurn, type StartOfTurnResult } from './turn-start';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** Start-of-turn pass plus the dots other creatures placed on their own turn start (`dot.tick: 'sourceTurnStart'`). */
export function processTurnStart(
    participant: BattleParticipant,
    currentRound: number,
    allParticipants: BattleParticipant[],
    rng: Rng = Math.random,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): StartOfTurnResult {
    const turn = processStartOfTurn(
        participant,
        currentRound,
        allParticipants,
        rng,
        map,
        rules
    );

    const sourced = tickSourceDots(turn.participants, participant.basicInfo.id, {
        round: currentRound,
        rng,
        map: turn.map ?? map,
        rules,
    });

    if (sourced.participants === turn.participants) return turn;

    return {
        ...turn,
        participants: sourced.participants,
        abilityMessages: [...turn.abilityMessages, ...sourced.messages],
    };
}
