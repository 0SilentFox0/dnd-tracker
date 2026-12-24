import type { CorruptionState } from './types';

/** Mutations stay; only points are lost (never below 0) */
export function purgeCorruption(
    state: CorruptionState,
    n: number
): CorruptionState {
    const { last: _last, ...rest } = state;

    return { ...rest, points: Math.max(0, state.points - Math.max(0, n)) };
}
