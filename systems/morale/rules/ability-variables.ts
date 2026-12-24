import type { AbilityVariables } from '@/lib/utils/battle/kit';
import { ownMorale } from '@/systems/morale/rules/effects';

export const MORALE_ABILITY_VARIABLES: AbilityVariables = { morale: ownMorale };
