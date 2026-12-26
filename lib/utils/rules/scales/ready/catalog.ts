import type { ReadyScaleId } from './ids';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import type { ReadyMechanicId } from '@/lib/utils/rules/mechanics/ready/ids';
import type { Scale } from '@/lib/utils/rules/scales/schema';

export const DEFAULT_SCALE_BOUND = 3;

export interface ReadyScale {
    /** The ready mechanics that come with the scale */
    mechanics: readonly ReadyMechanicId[];
    /** `bound`: the scale runs from `-bound` to `bound` */
    build(bound: number): Scale;
}

export const READY_SCALES: Record<ReadyScaleId, ReadyScale> = {
    courage: {
        mechanics: ['courage', 'panic'],
        build: (bound) => ({
            id: 'courage',
            // empty until the DM renames it: screens and logs translate `gameTerms.readyScales.<id>`
            name: '',
            enabled: true,
            color: WORLD_SESSION_COLORS[1],
            appliesTo: 'all',
            min: -bound,
            max: bound,
            start: 0,
            visibleTo: 'allies',
            keep: 'battle',
            recovery: [],
            fear: true,
            thresholds: [],
            ready: 'courage',
        }),
    },
};
