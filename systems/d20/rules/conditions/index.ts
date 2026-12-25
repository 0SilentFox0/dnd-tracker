import { applyCondition5e } from './apply';
import { syncExhaustion } from './exhaustion';
import { CONDITION_5E_KEYS } from './keys';
import { conditionEffectInput } from './registry';

import type { RuleSystemConditionSet } from '@/lib/utils/rules/systems/types';
import { MAX_EXHAUSTION } from '@/systems/d20/constants/exhaustion';

export const D20_CONDITION_SET: RuleSystemConditionSet = {
    keys: CONDITION_5E_KEYS,
    form: {
        sourced: ['frightened', 'charmed'],
        maxLevels: (key) => (key === 'exhaustion' ? MAX_EXHAUSTION : undefined),
        saveAbility: 'constitution',
    },
    labelKey: (key) => `battleCommon.conditions.${key}`,
    logKey: (key) => `battleActions.condition.lower.${key}`,
    enabled: (rules) => rules.conditions.enabled,
    custom: (rules) => rules.conditions.custom,
    restack: syncExhaustion,
    apply: applyCondition5e,
    effectInput: conditionEffectInput,
};
