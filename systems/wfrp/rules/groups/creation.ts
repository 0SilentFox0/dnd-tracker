import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const CREATION_GROUP: Addon<RuleSystemDefinition> = {
    id: 'creation',
    build: () => ({ creation: true }),
};
