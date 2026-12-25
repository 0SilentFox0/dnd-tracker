import { selfCentered } from './spell-flow-guards';
import type { SpellFlowState, SpellPick } from './spell-flow-types';

export const isAimed = (pick: SpellPick): boolean =>
    pick.targetMode !== 'none' &&
    pick.targetMode !== 'all' &&
    !selfCentered(pick);

/** The declared extension has moved the reach of the spell since it was aimed, or no target is left */
export function reaimDue({ pick, aimed, targetIds }: SpellFlowState): boolean {
    if (!pick?.reach || !aimed || !isAimed(pick)) return false;

    const { targets, range = 0, size } = pick.reach;

    if (pick.targetMode === 'template')
        return range !== (aimed.range ?? 0) || size !== aimed.size;

    return (
        targetIds.length === 0 ||
        targets > aimed.targets ||
        range > (aimed.range ?? 0)
    );
}

/** The chosen targets stay, so one click adds what was declared; a push measures its cell from the target and starts anew */
export const toReaim = (s: SpellFlowState): SpellFlowState => ({
    ...s,
    step: 'targets',
    reaiming: true,
    error: undefined,
    ...(s.pick?.destination && { targetIds: [], cell: undefined }),
});
