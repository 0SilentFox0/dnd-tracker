import { type BookSection, sectionOf } from './types';

import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import { moduleToggles } from '@/lib/utils/rules/systems/catalog';

export const systemSection: BookSection = ({ t, rules }) => {
    const modules = moduleToggles(rules.system)
        .filter((m) => m.active)
        .map(
            ({ id }) =>
                `${t(`gameTerms.module.${id}.name`)}: ${t(`gameTerms.module.${id}.summary`)}`
        );

    return sectionOf(t, 'system', [
        {
            title: t(`gameTerms.${ruleSystemLabelKey(rules.system.key)}`),
            lines: [],
            note: t('ruleBook.system.base'),
        },
        ...(modules.length > 0
            ? [{ title: t('ruleBook.system.modules'), lines: modules }]
            : []),
    ]);
};
