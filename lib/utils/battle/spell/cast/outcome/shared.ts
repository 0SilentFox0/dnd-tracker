import type { Outcome } from '@/lib/utils/battle/spell/cast/state';

export const SKIPPED: Outcome = { skip: true, factor: 0, raceMultiplier: 0 };

export const UNAFFECTED: Outcome = { skip: false, factor: 1, raceMultiplier: 1 };
