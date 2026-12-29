import { type BookSection, sectionOf } from './types';

import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import { moduleToggles } from '@/lib/utils/rules/systems/catalog';

export const systemSection: BookSection = ({ t, rules }) => {
    const { key } = rules.system;

    const modules = moduleToggles(rules.system)
        .filter((m) => m.active)
        .map(({ id }) => ({
            title: t(`gameTerms.module.${id}.name`),
            gist: t(`gameTerms.module.${id}.summary`),
        }));

    return sectionOf(t, 'system', [
        {
            title: t(`gameTerms.${ruleSystemLabelKey(key)}`),
            gist: t(`ruleBook.systemSummary.${key}`),
        },
        ...modules,
    ]);
};
