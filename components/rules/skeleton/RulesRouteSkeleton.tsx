'use client';

import { usePathname } from 'next/navigation';

import { RuleGroupSkeleton } from './RuleGroupSkeleton';
import { RulesDashboardSkeleton } from './RulesDashboardSkeleton';

/** Skeleton of the rules route being entered: the dashboard or a group page */
export function RulesRouteSkeleton() {
    return usePathname()?.endsWith('/dm/rules') ? (
        <RulesDashboardSkeleton />
    ) : (
        <RuleGroupSkeleton />
    );
}
