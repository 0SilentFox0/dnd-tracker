import { takesTurn } from '@/lib/utils/abilities/engine/core/participants';
import {
    advanceTurn,
    type AdvanceTurnInput,
} from '@/lib/utils/battle/turn/advance-turn';
import { losesTurn } from '@/lib/utils/battle/turn/start/mechanic-turn';

/** A mechanic that downs or halts the first to act in the same call passes the turn on */
export function passLostFirstTurn(input: AdvanceTurnInput) {
    const first = input.participants[input.scene.turnIndex];

    if (
        first?.battleData.mechanicsTurnRound !== 1 ||
        first.battleData.pendingChecks?.length ||
        (takesTurn(first, 1) && !losesTurn(first))
    )
        return null;

    return advanceTurn(input);
}
