import { finishSpellAction } from '@/lib/utils/battle/spell/cast/finish';
import {
    type CastCost,
    payCastCost,
} from '@/lib/utils/battle/spell/cast/pay-cost';
import type { CastSettle } from '@/lib/utils/battle/spell/cast/prepare-cast-test';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellResult } from '@/lib/utils/battle/types/spell-process';

type FinishBase = Omit<
    Parameters<typeof finishSpellAction>[1],
    'details' | 'fizzled' | 'cancelledBy'
>;

export interface FizzleInput {
    cost: CastCost;
    settle?: CastSettle;
    finish: FinishBase;
    cancelledBy?: string;
}

/** A failed or countered cast still pays its cost and settles the test, then ends without effects */
export function fizzleCast(
    state: SpellCastState,
    { cost, settle, finish, cancelledBy }: FizzleInput
): CastSpellResult {
    payCastCost(state, cost, settle);

    return finishSpellAction(state, {
        ...finish,
        ...(settle && { details: settle.cast.details }),
        fizzled: true,
        ...(cancelledBy !== undefined && { cancelledBy }),
    });
}
