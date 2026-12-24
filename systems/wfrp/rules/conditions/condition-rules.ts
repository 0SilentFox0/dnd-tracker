import { wfrpState, withWfrpState } from '../state';
import type { WfrpConditionRule, WfrpConditionRules } from '../magic/spell-state';

import type { BattleParticipant } from '@/types/battle';

export const conditionRulesOf = (p: BattleParticipant): WfrpConditionRules =>
    wfrpState(p).conditionRules ?? {};

export const conditionRuleOf = (
    p: BattleParticipant,
    key: string
): WfrpConditionRule | undefined => conditionRulesOf(p)[key];

export const conditionLocked = (p: BattleParticipant, key: string): boolean =>
    conditionRuleOf(p, key)?.lock === true;

/** `undefined` erases the rule; an emptied map is dropped from the state */
export function withConditionRule(
    p: BattleParticipant,
    key: string,
    rule: WfrpConditionRule | undefined
): BattleParticipant {
    if (rule === undefined && !conditionRuleOf(p, key)) return p;

    const { [key]: _gone, ...rest } = conditionRulesOf(p);

    const next = rule ? { ...rest, [key]: rule } : rest;

    return withWfrpState(p, {
        conditionRules: Object.keys(next).length > 0 ? next : undefined,
    });
}
