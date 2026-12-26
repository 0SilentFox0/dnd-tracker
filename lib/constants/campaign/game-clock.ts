export const MINUTES_PER_DAY = 1440;

export const MAX_CLOCK_STEP = 43200;

export const REST_MINUTES: Record<'short' | 'long', number> = {
    short: 60,
    long: 480,
};

export const DURATION_UNIT_MINUTES = {
    minute: 1,
    hour: 60,
    day: MINUTES_PER_DAY,
} as const;
