import { describeCondition } from './registry/condition-describe';
import { describeEffect } from './registry/effects';
import { limitsSegments } from './registry/labels';
import { describeTrigger } from './registry/triggers';
import type { Ability } from './schema';
import { type AbilityFlowSummary, seg } from './segments';

export function summarizeAbility(a: Ability): AbilityFlowSummary {
    return {
        when: describeTrigger(a.trigger),
        if: [
            ...(a.condition ? describeCondition(a.condition) : []),
            ...(a.save
                ? [
                      seg('summary.conditions.initialSave', {
                          ability: seg(`options.abilities.${a.save.ability}`),
                          dc: a.save.dc,
                      }),
                  ]
                : []),
        ],
        then: a.effects.map(describeEffect),
        limits: limitsSegments(a.limits),
    };
}
