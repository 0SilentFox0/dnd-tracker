import { applyTo } from '@/lib/utils/battle/spell/cast/hit/effects';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';

/** A dot anchored (`linkedToCondition: true`) to a save-ends grant of the same cast: grants land after the main effects, so it waits for them. */
export const isGrantLinkedDot = (
    effect: { kind: string; linkedToCondition?: unknown },
    all: readonly { kind: string; saveEnds?: unknown }[]
): boolean =>
    effect.kind === 'dot' &&
    effect.linkedToCondition === true &&
    all.some((e) => e.kind === 'grantAbility' && !!e.saveEnds);

export function applyGrantLinkedDots(
    state: SpellCastState,
    all: readonly { kind: string; saveEnds?: unknown }[]
): void {
    state.spell.definition.effects.forEach((effect, effectIndex) => {
        if (!isGrantLinkedDot(effect, all)) return;

        for (const [index, id] of state.targetIds.entries())
            applyTo(state, effect, effectIndex, id, index);
    });
}
