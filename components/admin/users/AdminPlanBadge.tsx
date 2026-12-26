'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import type { AdminUserPlan } from '@/types/platform/admin';

export function AdminPlanBadge({ plan }: { plan: AdminUserPlan }) {
    const t = useTranslations('admin.plan');

    const names = useTranslations('billing');

    const note =
        plan.source === 'grant' && plan.grant
            ? plan.grant.expiresAt
                ? t('giftUntil', { date: plan.grant.expiresAt.slice(0, 10) })
                : t('giftForever')
            : plan.source === 'free'
              ? null
              : t(`source.${plan.source}`);

    return (
        <HudPill tone={plan.plan === 'free' ? undefined : 'accent'}>
            {names(`plans.${plan.plan}.name`)}
            {note && ` · ${note}`}
        </HudPill>
    );
}
