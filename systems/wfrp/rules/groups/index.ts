import { CAREERS_GROUP } from './careers';
import { CREATION_GROUP } from './creation';
import { MAGIC_GROUP } from './magic';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

/** In the order the composition gives them once they are modules: alphabetical, a dependency first; magic comes `after` psychology */
export const WFRP_GROUPS: readonly Addon<RuleSystemDefinition>[] = [
    CAREERS_GROUP,
    CREATION_GROUP,
    MAGIC_GROUP,
];
