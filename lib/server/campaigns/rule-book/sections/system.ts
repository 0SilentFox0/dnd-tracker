import { type BookSection, linesCard, sectionOf } from './types';

import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import { moduleToggles } from '@/lib/utils/rules/systems/catalog';

export const systemSection: BookSection = ({ t, rules }) => {
    const modules = moduleToggles(rules.system)
        .filter((m) => m.active)
        .map(
            ({ id }) =>
                `${t(`gameTerms.module.${id}.name`)}: ${t(`gameTerms.module.${id}.summary`)}`
        );

    const entries = [
        {
            title: t(`gameTerms.${ruleSystemLabelKey(rules.system.key)}`),
            lines: [],
            note: t('ruleBook.system.base'),
        },
        ...(modules.length > 0
            ? [{ title: t('ruleBook.system.modules'), lines: modules }]
            : []),
    ];

    return sectionOf(t, 'system', entries.map(linesCard));
};
