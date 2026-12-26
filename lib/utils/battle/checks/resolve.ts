import { openChecksOf } from './queue';

import {
    findParticipant,
    resolvedAbilitiesOf,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    finishRun,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import {
    absorbEffect,
    newState,
} from '@/lib/utils/abilities/engine/core/run/run-state';
import type {
    AbilityRunContext,
    AbilityRunResult,
} from '@/lib/utils/abilities/engine/core/types';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { settleCheck } from '@/lib/utils/abilities/registry/effects/check';
import type { AnyEffect } from '@/lib/utils/abilities/schema';
import type { BattleParticipant } from '@/types/battle';

/** Closes the entry and runs the branch the rolls choose */
export function resolveCheck(
    ps: BattleParticipant[],
    rollerId: string,
    checkId: string,
    rolls: readonly number[],
    ctx: AbilityRunContext,
    { auto }: { auto: boolean }
): AbilityRunResult {
    const roller = findParticipant(ps, rollerId);

    const check = roller && openChecksOf(roller).find((c) => c.id === checkId);

    if (!check) return finishRun(newState(ps), ctx);

    const rest = roller.battleData.pendingChecks?.filter((c) => c !== check);

    const state = newState(
        updateParticipant(ps, rollerId, (p) => ({
            ...p,
            battleData: {
                ...p.battleData,
                pendingChecks: rest?.length ? rest : undefined,
            },
        }))
    );

    const owner = findParticipant(state.ps, check.ownerId);

    const ability =
        (owner &&
            resolvedAbilitiesOf(owner).find(
                (a) => a.key === check.abilityKey
            )) ??
        check.fallback;

    const effect = ability?.effects[check.effectIndex] as AnyEffect | undefined;

    if (!owner || !ability || effect?.kind !== 'check')
        return finishRun(state, ctx);

    const deep = { ...ctx, depth: check.depth };

    const result = settleCheck(
        {
            participants: state.ps,
            ability,
            effectIndex: check.effectIndex,
            ownerId: check.ownerId,
            effect,
            targetIds: [rollerId],
            event: check.event,
            ctx: deep,
        },
        check,
        { rollerId, rolls, auto },
        applyEffect
    );

    absorbEffect(state, result, ability, deep, runAbilities);

    // the fallen are settled here even for a check queued by a nested run
    return finishRun(state, { ...ctx, depth: 0 });
}
