import { nonEmpty, plainMechanic } from './plain';
import { isHandWritten, readyCard } from './ready-mechanics';

import 'server-only';
import { formatText } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import { describeMechanic } from '@/lib/server/campaigns/rule-text';
import {
    type CustomMechanic,
    mechanicLabel,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleCard } from '@/types/rule-book';

export function readsHiddenScale(m: CustomMechanic, rules: Ruleset): boolean {
    const used = scaleIdsOf(m.ability);

    return rules.scales.list.some(
        (s) => s.visibleTo === 'dm' && used.has(s.id)
    );
}

/** All a player may read of a mechanic on a DM-only scale */
export const secretCard = (t: Translator, title: string): RuleCard => ({
    title,
    gist: t('ruleBook.secret'),
    secret: true,
});

export function mechanicCard(
    t: Translator,
    m: CustomMechanic,
    rules: Ruleset
): RuleCard {
    const title = formatText(t, mechanicLabel(m));

    if (readsHiddenScale(m, rules)) return secretCard(t, title);

    return {
        title,
        who: t(`ruleBook.appliesTo.${m.appliesTo}`),
        ...(isHandWritten(m, rules)
            ? {
                  ...readyCard(t, m.ready),
                  ...(m.playerNote && { gist: m.playerNote }),
              }
            : plainMechanic(t, m, rules)),
        exact: nonEmpty(describeMechanic(t, m, rules).lines),
    };
}
