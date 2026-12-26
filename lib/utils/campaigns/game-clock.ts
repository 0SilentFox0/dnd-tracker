import { MINUTES_PER_DAY } from '@/lib/constants/campaign/game-clock';
import { clamp } from '@/lib/utils/common/clamp';

/** How many days recovery counts in one move of the clock at most */
const MAX_DAYS = 30;

/** Midnights the clock passed going from `before` to `after` minutes */
export const daysCrossed = (before: number, after: number): number =>
    clamp(
        Math.floor(after / MINUTES_PER_DAY) -
            Math.floor(before / MINUTES_PER_DAY),
        0,
        MAX_DAYS
    );
