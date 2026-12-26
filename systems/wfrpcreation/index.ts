import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const WFRPCREATION_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    creation: true,
}));
