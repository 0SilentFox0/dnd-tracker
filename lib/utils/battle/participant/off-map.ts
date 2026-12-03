import type { ActiveEffect, BattleParticipant } from '@/types/battle';

export type OffMapState = NonNullable<ActiveEffect['offMap']>;

export const offMapOf = (p: BattleParticipant): OffMapState | undefined =>
    p.battleData.activeEffects?.find((e) => e.offMap)?.offMap;

export const isOffMap = (p: BattleParticipant): boolean =>
    !!p.battleData.activeEffects?.some((e) => e.offMap);

/** Both on the grid, both ethereal, or a swallowed creature and its host. */
export function canInteract(a: BattleParticipant, b: BattleParticipant): boolean {
    if (a.basicInfo.id === b.basicInfo.id) return true;

    const x = offMapOf(a);

    const y = offMapOf(b);

    if (!x && !y) return true;

    if (x?.mode === 'ethereal' && y?.mode === 'ethereal') return true;

    return (
        (x?.mode === 'engulfed' && x.hostId === b.basicInfo.id) ||
        (y?.mode === 'engulfed' && y.hostId === a.basicInfo.id)
    );
}
