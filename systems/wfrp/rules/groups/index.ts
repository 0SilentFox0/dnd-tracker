import { CREATION_GROUP } from './creation';
import { MAGIC_GROUP } from './magic';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

/** In the order the composition gives them once they are modules: alphabetical, a dependency first */
export const WFRP_GROUPS: readonly Addon<RuleSystemDefinition>[] = [
    CREATION_GROUP,
    MAGIC_GROUP,
];
