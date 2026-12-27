import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { finishSpellAction } from '@/lib/utils/battle/spell/cast/steps/finish';
import {
    type CastCost,
    payCastCost,
} from '@/lib/utils/battle/spell/cast/steps/pay-cost';
import type { CastSettle } from '@/lib/utils/battle/spell/cast/steps/prepare-cast-test';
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
    /** Runs once the price is paid */
    consequences?: () => void;
}

/** A failed or countered cast still pays its cost and settles the test, then ends without effects */
export function fizzleCast(
    state: SpellCastState,
    { cost, settle, finish, cancelledBy, consequences }: FizzleInput
): CastSpellResult {
    payCastCost(state, cost, settle);
    consequences?.();

    return finishSpellAction(state, {
        ...finish,
        ...(settle && { details: settle.cast.details }),
        fizzled: true,
        ...(cancelledBy !== undefined && { cancelledBy }),
    });
}
