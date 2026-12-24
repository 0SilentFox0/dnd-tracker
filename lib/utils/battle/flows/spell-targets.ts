import { selfCentered } from './spell-flow-guards';
import type { SpellFlowState } from './spell-flow-types';

import type { GridPoint } from '@/types/battle-grid';

const keepIds = (
    picked: Record<string, string> | undefined,
    ids: string[]
) =>
    picked &&
    Object.fromEntries(Object.entries(picked).filter(([id]) => ids.includes(id)));

export function toggleTarget(s: SpellFlowState, id: string): SpellFlowState {
    if (s.pick?.targetMode === 'single')
        return {
            ...s,
            targetIds: [id],
            cell: undefined,
            saves: {},
            pickedIds: undefined,
        };

    if (s.targetIds.includes(id)) {
        const { [id]: _gone, ...saves } = s.saves;

        const targetIds = s.targetIds.filter((x) => x !== id);

        return {
            ...s,
            targetIds,
            saves,
            pickedIds: keepIds(s.pickedIds, targetIds),
        };
    }

    if (
        s.pick?.maxTargets !== undefined &&
        s.targetIds.length >= s.pick.maxTargets
    )
        return s;

    return { ...s, targetIds: [...s.targetIds, id] };
}

export function aimTemplate(
    s: SpellFlowState,
    { aim, targetIds }: { aim: GridPoint; targetIds: string[] }
): SpellFlowState {
    if (s.step !== 'targets' || s.pick?.targetMode !== 'template') return s;

    return { ...setTargets(s, targetIds), aim };
}

const setTargets = (s: SpellFlowState, ids: string[]): SpellFlowState => ({
    ...s,
    targetIds: ids,
    saves: Object.fromEntries(
        Object.entries(s.saves).filter(([id]) => ids.includes(id))
    ),
    pickedIds: keepIds(s.pickedIds, ids),
});

function withTargets(s: SpellFlowState, ids: string[]): SpellFlowState {
    if (
        ids.length === s.targetIds.length &&
        ids.every((id, i) => id === s.targetIds[i])
    )
        return s;

    return setTargets(s, ids);
}

export function withLiveAimTargets(
    s: SpellFlowState,
    liveIds: string[]
): SpellFlowState {
    return s.pick?.targetMode === 'template' && (s.aim || selfCentered(s.pick))
        ? withTargets(s, liveIds)
        : s;
}

export function withAllTargets(
    s: SpellFlowState,
    sideIds: string[]
): SpellFlowState {
    return s.pick?.targetMode === 'all' ? withTargets(s, sideIds) : s;
}

export function withChainTargets(
    s: SpellFlowState,
    chainIds: string[]
): SpellFlowState {
    return s.pick?.chain && s.targetIds.length > 0
        ? withTargets(s, chainIds)
        : s;
}
