import { applyWithOutcome } from '@/lib/utils/battle/spell/cast/hit/effects';
import type { Outcome, SpellCastState } from '@/lib/utils/battle/spell/cast/state';

const UNGATED: Outcome = { skip: false, factor: 1, raceMultiplier: 1 };

/** Effects the targets that passed the save receive; indexed after the spell's own effects so timed keys never collide. */
export function applyOnSuccessEffects(
    state: SpellCastState,
    targetIds: readonly string[]
): void {
    const { resolution } = state.spell.definition;

    if (resolution.kind !== 'save' || !resolution.onSuccessEffects) return;

    const offset = state.spell.definition.effects.length;

    for (const [index, id] of targetIds.entries()) {
        if (!state.outcomes.get(id)?.save?.success) continue;

        resolution.onSuccessEffects.forEach((effect, i) =>
            applyWithOutcome(state, effect, {
                effectIndex: offset + i,
                id,
                index,
                forced: UNGATED,
            })
        );
    }
}
