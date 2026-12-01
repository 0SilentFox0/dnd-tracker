// TODO contract: this module should own the stacking gate that is always on in core today.
// Move the gate in when core exposes a slot for it, so a composition without this module has no stacks; until then it is a no-op marker.
import { defineAddon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const UNITSTACKS_MODULE = defineAddon<RuleSystemDefinition>(() => ({}));
