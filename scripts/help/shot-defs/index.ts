import { ADDED_SHOTS } from './additions';
import { BATTLE_SHOTS } from './battle';
import { CAMPAIGN_SHOTS } from './campaign';
import { LIBRARY_SCENARIO_SHOTS } from './libraries-scenario';
import { RULES_SHOTS } from './rules';
import { WORLD_SHOTS } from './world';

import type { ShotDef } from '@/lib/onboarding/help/shots';

/** Captured, the article block comes with its text: an id leaves this list together with that */
export const AWAITING_ARTICLE: string[] = [];

/** Each has a file, metadata and, unless awaiting one, a `shot` block in an article */
export const SHOTS: ShotDef[] = [
    ...CAMPAIGN_SHOTS,
    ...BATTLE_SHOTS,
    ...WORLD_SHOTS,
    ...LIBRARY_SCENARIO_SHOTS,
    ...RULES_SHOTS,
    ...ADDED_SHOTS,
];
