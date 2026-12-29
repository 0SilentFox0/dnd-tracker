import type { SectionBook } from '@/lib/utils/systems-kit/rules';

export const deathSavesBook: SectionBook = (t, _values, rules) => {
    const { enabled, unitsDieAtZero } = rules.deathSaves;

    if (!enabled) return null;

    return {
        title: t('ruleBookDeathSaves.title'),
        gist: t('ruleBookDeathSaves.gist'),
        when: t('ruleBookDeathSaves.when'),
        steps: [
            t('ruleBookDeathSaves.roll'),
            t('ruleBookDeathSaves.damage'),
            t('ruleBookDeathSaves.massive'),
            ...(unitsDieAtZero ? [t('ruleBookDeathSaves.units')] : []),
        ],
        results: (['success', 'fail', 'twenty', 'one'] as const).map((key) => ({
            label: t(`ruleBookDeathSaves.results.${key}.label`),
            text: t(`ruleBookDeathSaves.results.${key}.text`),
        })),
    };
};
