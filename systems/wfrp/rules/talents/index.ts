import { readCharacteristics } from '../characteristics/keys';
import { talentGroups } from './groups';

import type { RuleSystemAdvancement } from '@/lib/utils/rules/systems/types';

export { talentGroups } from './groups';

export const WFRP_ADVANCEMENT: RuleSystemAdvancement = {
    talentsOf: (row) => readCharacteristics(row).talents,
    talentGroups,
};
