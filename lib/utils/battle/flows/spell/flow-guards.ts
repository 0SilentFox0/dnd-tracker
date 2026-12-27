import type { SpellFlowState, SpellPick } from './flow-types';

export const selfCentered = (p: SpellPick | undefined) =>
    p?.template?.shape === 'emanation';

export const needsRolls = (p: SpellPick) =>
    p.needsSaves ||
    !!p.needsAttackRolls ||
    !!p.castTest ||
    !!p.layerRoll ||
    p.diceSlots.length > 0;

export const optionMissing = (s: SpellFlowState): boolean =>
    !!s.pick?.options && s.optionIndex === undefined;

export const choiceNeeded = (s: SpellFlowState): boolean => {
    const c = s.pick?.choice;

    return (
        !!c &&
        (c.onOption === undefined || c.onOption === s.optionIndex)
    );
};

export const perTargetChoice = (s: SpellFlowState): boolean => {
    const c = s.pick?.choice;

    return c?.kind === 'unit' && !!c.effect.perTarget && choiceNeeded(s);
};

export const choiceMissing = (s: SpellFlowState): boolean => {
    if (!choiceNeeded(s)) return false;

    if (perTargetChoice(s))
        return (
            s.targetIds.length === 0 ||
            s.targetIds.some((id) => !s.pickedIds?.[id])
        );

    return !s.pickedId;
};

export function rollsComplete(s: SpellFlowState): boolean {
    if (!s.pick) return false;

    return (
        s.pick.diceSlots.every((_, i) => typeof s.damage[i] === 'number') &&
        (!(s.pick.castTest || s.pick.layerRoll) || castTestRolled(s))
    );
}

function castTestRolled(s: SpellFlowState): boolean {
    if (s.castServer) return true;

    return s.castRoll !== undefined;
}

export const pickedForTargets = (s: SpellFlowState): Record<string, string> =>
    Object.fromEntries(
        s.targetIds.flatMap((id) => {
            const picked = s.pickedIds?.[id];

            return picked ? [[id, picked]] : [];
        })
    );
