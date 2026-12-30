import type { SectionBook } from '@/lib/utils/systems-kit/rules';
import {
    advancementFor,
    CAREER_ADVANCE_XP,
} from '@/systems/wfrpcareers/rules/advancement/canon-tracks';

export const advancementBook: SectionBook = (t, _values, rules) => {
    // the preset is read bare: the wfrp surface would pull its whole rules into the sections
    const canon = rules.edition.preset === 'canon5e';

    const { career, characteristic, skill } = advancementFor(rules.advancement, {
        xpTables: rules.edition.preset,
    });

    const [first, second, third] = career.ticksRequired;

    const times = career.outOfCareerMultiplier;

    const prices = ({ brackets }: typeof skill) =>
        brackets
            .map((b) =>
                t(`ruleBookCareers.${canon ? 'priceNth' : 'price'}`, {
                    upTo: b.upTo,
                    cost: b.cost,
                })
            )
            .join('; ');

    return {
        title: t('ruleBookCareers.title'),
        gist: t('ruleBookCareers.gist'),
        steps: [
            t('ruleBookCareers.dearer'),
            ...(canon ? [t('ruleBookCareers.onlyBasic')] : []),
            ...(times > 1 ? [t('ruleBookCareers.outside', { times })] : []),
            t('ruleBookCareers.ticks', { first, second, third }),
            ...(canon
                ? [t('ruleBookCareers.fee', { cost: CAREER_ADVANCE_XP })]
                : []),
        ],
        exact: [
            t('ruleBookCareers.characteristics', {
                list: prices(characteristic),
            }),
            t('ruleBookCareers.skills', { list: prices(skill) }),
        ],
    };
};
