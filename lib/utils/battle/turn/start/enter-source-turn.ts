import { tickSourceDots } from './dot-tick';
import { rollSourceSaveEnds } from './source-saves';
import { processStartOfTurn, type StartOfTurnResult } from './turn-start';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { resetSwallowDamage } from '@/lib/utils/battle/participant/presence/swallow';
import { tickCasterClocks } from '@/lib/utils/battle/turn/caster-clock';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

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

    const id = participant.basicInfo.id;

    const fresh = {
        ...turn,
        participant: resetSwallowDamage(turn.participant),
        participants: turn.participants.map((p) =>
            p.basicInfo.id === id ? resetSwallowDamage(p) : p
        ),
    };

    const sourced = tickSourceDots(fresh.participants, id, {
        round: currentRound,
        rng,
        map: turn.map ?? map,
        rules,
    });

    const saved = rollSourceSaveEnds(sourced.participants, id, {
        round: currentRound,
        rng,
        rules,
    });

    const clocks = tickCasterClocks(saved.participants, id, 'turnStart');

    return {
        ...fresh,
        participants: clocks.participants,
        expiredEffects: [...turn.expiredEffects, ...clocks.messages],
        abilityMessages: [
            ...turn.abilityMessages,
            ...sourced.messages,
            ...saved.messages,
        ],
    };
}
