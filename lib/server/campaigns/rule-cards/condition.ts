import { nonEmpty, plainEffects } from './plain';

import 'server-only';
import type { Translator } from '@/lib/i18n/translate/translator';
import { describeCondition } from '@/lib/server/campaigns/rule-text';
import { typedConditionLabel } from '@/lib/utils/abilities/registry/labels';
import { abilityRegistryOf, renderSegment } from '@/lib/utils/abilities/segments';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { CustomCondition } from '@/lib/utils/rules/share/pack';
import type { RuleCard } from '@/types/rule-book';

export function conditionCard(
    t: Translator,
    c: CustomCondition,
    rules: Ruleset
): RuleCard {
    const markers = c.markers.map((key) => {
        const label = typedConditionLabel(key);

        return typeof label === 'string'
            ? label
            : renderSegment(abilityRegistryOf(t), label);
    });

    const effects = (c.abilityEffects ?? []).map((effect) => {
        const text = plainEffects(t, [effect], rules);

        return text
            ? t('ruleBook.plain.happens', { effect: text })
            : t('ruleBook.plain.special');
    });

    return {
        title: c.name,
        gist: c.description || t('ruleBook.condition.own'),
        steps: nonEmpty([
            ...(markers.length > 0
                ? [
                      `${t('ruleBook.condition.markers', { names: markers.join(', ') })}.`,
                  ]
                : []),
            ...new Set(effects),
        ]),
        exact: nonEmpty(describeCondition(t, c, rules).lines),
    };
}
