import type { ReadyScaleId } from './ids';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import type { ReadyMechanicId } from '@/lib/utils/rules/mechanics/ready/ids';
import type { Scale } from '@/lib/utils/rules/scales/schema';

export const DEFAULT_SCALE_BOUND = 3;

/** Stored names of the module a ready scale replaced */
export interface LegacyScaleNames {
    /** `modifyStat` stat */
    stat: string;
    /** Effect kind with a signed `delta` */
    change: string;
    /** Formula variable */
    variable: string;
    /** Trigger event fired by the check */
    trigger: string;
    flags: Readonly<
        Record<string, 'scaleFloor' | 'scaleIgnore' | 'scaleChance'>
    >;
    /** The own value of a hero or creature in `characteristics` */
    storedPath: readonly string[];
}

export interface ScaleTakeover {
    /** The retired module: its id in `system.modules` and its `ext` entry in battle states */
    module: string;
    /** `section.item` of the stored rules whose `false` had it off */
    switchedBy?: string;
    /** Where the stored rules keep the largest value: the scale runs from minus it to it */
    bound: readonly string[];
    names: LegacyScaleNames;
    /** Fields of a rolled and not yet applied check in the module's scene entry `pending` */
    pendingCheck: { result: string; extra: string; skip: string };
}

export interface ReadyScale {
    /** The ready mechanics that come with the scale */
    mechanics: readonly ReadyMechanicId[];
    takeover?: ScaleTakeover;
    /** `bound`: the scale runs from `-bound` to `bound` */
    build(bound: number): Scale;
}

export const READY_SCALES: Record<ReadyScaleId, ReadyScale> = {
    courage: {
        mechanics: ['courage', 'panic'],
        takeover: {
            module: 'morale',
            switchedBy: 'morale.enabled',
            bound: ['morale', 'cap'],
            names: {
                stat: 'morale',
                change: 'changeMorale',
                variable: 'morale',
                trigger: 'moraleCheck',
                flags: {
                    minMorale: 'scaleFloor',
                    noNegativeMorale: 'scaleFloor',
                    ignoreMorale: 'scaleIgnore',
                    moraleChance: 'scaleChance',
                },
                storedPath: ['ext', 'morale', 'value'],
            },
            pendingCheck: {
                result: 'moraleResult',
                extra: 'hasExtraTurn',
                skip: 'shouldSkipTurn',
            },
        },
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
