import {
    canStandUp,
    coreActionAvailability,
    coreActionCost,
    coreActionTargets,
    costOfCoreAction,
} from './availability';
import { releaseInvalidGrapples } from './grapple';
import { meleeStrike } from './melee-strike';
import type { CoreActionKey } from './keys';
import { resolveMovement } from './movement';
import { CORE_ACTION_REGISTRY } from './registry';
import { runCoreAction } from './run';

import type { RuleSystemActions } from '@/lib/utils/rules/systems/types';

export const D20_ACTIONS: RuleSystemActions = {
    enabled: (rules) => rules.actions.enabled,
    catalog: CORE_ACTION_REGISTRY,
    cost: coreActionCost,
    price: (key, actor, participants) =>
        costOfCoreAction(key as CoreActionKey, actor, participants),
    targets: coreActionTargets,
    available: coreActionAvailability,
    canStandUp,
    run: runCoreAction,
    move: resolveMovement,
    meleeStrike,
    releaseInvalidGrapples,
};
