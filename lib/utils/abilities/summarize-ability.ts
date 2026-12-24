import { describeCondition } from './registry/condition-describe';
import { describeEffect } from './registry/effects';
import { limitsSegments } from './registry/labels';
import { describeTrigger } from './registry/triggers';
import type { Ability } from './schema';
import {
    type AbilityFlowSummary,
    draftSegments,
    seg,
    type Segment,
} from './segments';

function summarize(
    { trigger, condition, save, effects, limits }: Ability,
    part: (describe: () => Segment[]) => Segment[]
): AbilityFlowSummary {
    return {
        when: part(() => describeTrigger(trigger)),
        if: [
            ...(condition ? part(() => describeCondition(condition)) : []),
            ...(save
                ? [
                      seg('summary.conditions.initialSave', {
                          ability: seg(`options.abilities.${save.ability}`),
                          dc: save.dc,
                      }),
                  ]
                : []),
        ],
        then: effects.map((e) => part(() => describeEffect(e))),
        limits: part(() => limitsSegments(limits)),
    };
}

export const summarizeAbility = (a: Ability): AbilityFlowSummary =>
    summarize(a, (describe) => describe());

/** The same for an ability in a form, where any field may be empty. */
export const summarizeDraft = (a: Ability): AbilityFlowSummary =>
    summarize(a, draftSegments);
