'use client';

import { useTranslations } from 'next-intl';

import type { BudgetConflict } from '@/lib/utils/rules/action-budgets/conflicts';

export function BudgetConflictText({ code }: { code: BudgetConflict['code'] }) {
    return useTranslations('actionBudgets.conflicts')(code);
}
