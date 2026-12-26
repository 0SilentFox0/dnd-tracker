import { formulaContext } from './flat';

import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import type { Duration, Rounds } from '@/lib/utils/abilities/schema';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { clamp } from '@/lib/utils/common/clamp';
import { expandDice } from '@/lib/utils/common/dice';
import type { BattleParticipant } from '@/types/battle';

/** Resolves stored rounds to 1..MAX_DURATION_ROUNDS; a formula without an owner or with a broken value falls back to 1 */
export function roundsValue(
    r: Rounds,
    owner: BattleParticipant | undefined,
    rng?: Rng
): number {
    const raw =
        typeof r === 'number'
            ? r
            : Math.floor(
                  evaluateFormula(
                      expandDice(r.formula, rng ?? 'average'),
                      owner ? formulaContext(owner, undefined, r.formula) : {}
                  )
              );

    return Number.isFinite(raw) ? clamp(raw, 1, MAX_DURATION_ROUNDS) : 1;
}

export const durationRounds = (
    d: Duration,
    owner: BattleParticipant | undefined,
    rng?: Rng
): number => roundsValue(d.rounds, owner, rng);
