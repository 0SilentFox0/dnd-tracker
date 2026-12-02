// TODO contract (Q7 4.7): no stack gate exists in core. The only candidate, live HP/damage scaling of enemy units, runs in every composition and is not stacking, so it is not moved.
// Spots a future stack mechanic must reach through a hook: lib/utils/battle/balance/live-scale.ts:14,19; lib/server/battles/mutations/scale-units/scale-units-mutation.ts:17; lib/server/battles/operations.ts:526; components/battle/dm/tools/BattleBlock.tsx:71,118,129; lib/api/battle-ops.ts:226; lib/server/assistant/actions/battle-actions.ts:35.
import { defineAddon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const UNITSTACKS_MODULE = defineAddon<RuleSystemDefinition>(() => ({}));
