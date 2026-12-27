import 'server-only';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import { typedConditionLabel } from '@/lib/utils/abilities/registry/labels';
import type { StaticEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { hasCheck } from '@/lib/utils/abilities/schema/effects/nested-effects';
import {
    abilityRegistryOf,
    joinSegments,
    linesText,
    nameScales,
    renderSegment,
    type Segment,
} from '@/lib/utils/abilities/segments';
import { summarizeAbility } from '@/lib/utils/abilities/summarize-ability';
import { signed } from '@/lib/utils/common/format/format';
import {
    type CustomMechanic,
    mechanicLabel,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    type Scale,
    scaleLabel,
    type ScaleRecovery,
    type ScaleThreshold,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CustomCondition } from '@/lib/utils/rules/share/pack';
import type { RuleText } from '@/types/rules-share';

export const describeEffects = (
    t: Translator,
    effects: readonly StaticEffect[],
    rules: Ruleset
) =>
    effects
        .map((e) =>
            joinSegments(
                abilityRegistryOf(t),
                nameScales(describeEffect(e), rules.scales.list)
            )
        )
        .join('; ');

export function describeMechanic(
    t: Translator,
    m: CustomMechanic,
    rules: Ruleset
): RuleText {
    const flow = summarizeAbility(m.ability);

    const parts: Segment[][] = [flow.when, flow.if, ...flow.then, flow.limits];

    const lines = linesText(
        abilityRegistryOf(t),
        parts
            .filter((part) => part.length > 0)
            .map((part) => nameScales(part, rules.scales.list))
    );

    const note = [
        t(`ruleBook.appliesTo.${m.appliesTo}`),
        ...(hasCheck(m.ability.effects)
            ? [t(`ruleBook.rolls.${m.ability.rolls ?? 'player'}`)]
            : []),
    ].join(' · ');

    return { title: formatText(t, mechanicLabel(m)), lines, note };
}

function thresholdLine(
    t: Translator,
    { name, when, value, effects }: ScaleThreshold,
    rules: Ruleset
): string {
    const text = describeEffects(t, effects, rules);

    const key = `ruleBook.scale.threshold.${when}`;

    return text
        ? t(key, { value, name, effects: text })
        : t(`${key}Bare`, { value, name });
}

const recoveryLine = (t: Translator, { on, to }: ScaleRecovery): string => {
    const event = t(`ruleBook.recovery.${on}`);

    return to === 'start'
        ? t('ruleBook.scale.recoveryStart', { event })
        : t('ruleBook.scale.recoveryChange', { event, amount: signed(to) });
};

export function describeScale(
    t: Translator,
    s: Scale,
    rules: Ruleset
): RuleText {
    const lines = [
        t('ruleBook.scale.range', { min: s.min, max: s.max, start: s.start }),
        ...(s.description ? [s.description] : []),
        ...s.thresholds.map((threshold) => thresholdLine(t, threshold, rules)),
        ...s.recovery.map((recovery) => recoveryLine(t, recovery)),
    ];

    const note = [
        t(`ruleBook.appliesTo.${s.appliesTo}`),
        t(`ruleBook.keep.${s.keep}`),
        t(`ruleBook.visibility.${s.visibleTo}`),
        ...(s.fear ? [t('ruleBook.scale.fear')] : []),
    ].join(' · ');

    return { title: formatText(t, scaleLabel(s)), lines, note };
}

export function describeCondition(
    t: Translator,
    c: CustomCondition,
    rules: Ruleset
): RuleText {
    const registry = abilityRegistryOf(t);

    const markers = c.markers.map((key) => {
        const label = typedConditionLabel(key);

        return typeof label === 'string'
            ? label
            : renderSegment(registry, label);
    });

    const lines = [
        ...(c.description ? [c.description] : []),
        ...(markers.length > 0
            ? [t('ruleBook.condition.markers', { names: markers.join(', ') })]
            : []),
        ...(c.abilityEffects ?? []).map((effect) =>
            describeEffects(t, [effect], rules)
        ),
    ];

    return { title: c.name, lines };
}
