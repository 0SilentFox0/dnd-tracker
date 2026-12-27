'use client';

import { useTranslations } from 'next-intl';

import { MINOR_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import {
    type ActionBudgetsRules,
    MAIN_BUDGET,
} from '@/lib/utils/rules/action-budgets/schema';

/** The DM's name of a pool, or the built-in word for it */
export function useBudgetName(budgets: ActionBudgetsRules['budgets']) {
    const t = useTranslations('actionBudgets.budget');

    return (id: string): string => {
        const index = budgets.findIndex((b) => b.id === id);

        const own = budgets[index]?.name;

        if (own) return own;

        if (id === MAIN_BUDGET) return t('main');

        return id === MINOR_BUDGET ? t('minor') : t('extra', { n: index + 1 });
    };
}
