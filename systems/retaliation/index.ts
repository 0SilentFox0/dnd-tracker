import { retaliationAfterAttack } from './rules/after-attack';
import { retaliationResetState } from './rules/state';

import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const RETALIATION_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    combat: {
        afterAttack: [retaliationAfterAttack],
        turn: { resetState: [retaliationResetState] },
    },
}));
