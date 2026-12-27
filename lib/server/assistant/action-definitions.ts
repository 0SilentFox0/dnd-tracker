import { BATTLE_ACTIONS } from './actions/battles';
import { CAMPAIGN_ACTIONS } from './actions/campaign';
import { CHARACTER_PROGRESSION_ACTIONS } from './actions/character-progression';
import { CHARACTER_ACTIONS } from './actions/characters';
import { MECHANIC_DRAFT_ACTION } from './actions/mechanic-draft';
import { SCENARIO_ACTIONS } from './actions/scenario';
import { SHOW_ACTIONS } from './actions/show';
import { WORLD_ACTIONS } from './actions/world';
import { AI_READ_ACTIONS } from './reads';

import { CONTENT_ACTIONS } from '@/lib/server/assistant/actions/content/content';
import { HANDOFF_ACTIONS } from '@/lib/server/assistant/actions/handoff/handoffs';

/** The sole executable catalog, assembled from the completed domain adapters. */
export const ASSISTANT_ACTIONS = [
    ...CONTENT_ACTIONS,
    ...SCENARIO_ACTIONS,
    ...CAMPAIGN_ACTIONS,
    ...CHARACTER_ACTIONS,
    ...CHARACTER_PROGRESSION_ACTIONS,
    ...BATTLE_ACTIONS,
    ...SHOW_ACTIONS,
    ...WORLD_ACTIONS,
    ...HANDOFF_ACTIONS,
    MECHANIC_DRAFT_ACTION,
    ...AI_READ_ACTIONS,
];
