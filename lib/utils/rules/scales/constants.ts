import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import { DYNAMIC_STATS } from '@/lib/utils/abilities/schema/kinds';

// Free of zod and of the effect schemas: the player's entry chunks read these
export { SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';

export const MAX_SCALES = 8;

export const MAX_SCALE_THRESHOLDS = 6;

export const MAX_THRESHOLD_EFFECTS = 4;

export const MAX_SCALE_RECOVERY = 4;

export const SCALE_LIMIT = 100;

export const SCALE_APPLIES_TO = ['all', 'heroes', 'units'] as const;

export const SCALE_VISIBILITY = ['all', 'allies', 'dm'] as const;

export type ScaleVisibility = (typeof SCALE_VISIBILITY)[number];

export const SCALE_KEEP = ['battle', 'always'] as const;

export const SCALE_RECOVERY_EVENTS = [
    'shortRest',
    'longRest',
    'session',
    'day',
    'battleEnd',
] as const;

export const SCALE_THRESHOLD_WHEN = ['atLeast', 'atMost'] as const;

export const SCALE_COLORS = WORLD_SESSION_COLORS;

/** Stats a threshold may change: the others are baked in at the start of a battle */
export const THRESHOLD_STATS: ReadonlySet<string> = new Set([
    ...DYNAMIC_STATS,
    'speed',
    'scale',
]);

/** The DM's own scales, the only ones `MAX_SCALES` counts */
export const ownScales = <T extends { ready?: string }>(
    list: readonly T[]
): T[] => list.filter((s) => !s.ready);

/** The recovery event a rest holds */
export const REST_EVENTS: Record<
    'short' | 'long' | 'session',
    (typeof SCALE_RECOVERY_EVENTS)[number]
> = {
    short: SCALE_RECOVERY_EVENTS[0],
    long: SCALE_RECOVERY_EVENTS[1],
    session: SCALE_RECOVERY_EVENTS[2],
};
