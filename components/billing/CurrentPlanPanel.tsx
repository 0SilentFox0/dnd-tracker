import { useFormatter, useTranslations } from 'next-intl';

import { FormAlert } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { UNLIMITED } from '@/lib/constants/platform/plans';
import { isPaidPlan } from '@/lib/utils/billing/plan';
import { statusKey } from '@/lib/utils/billing/plan-display';
import type { BillingState } from '@/types/platform/billing';

export function CurrentPlanPanel({
    billing,
    portal,
}: {
    billing: BillingState;
    portal: { open: () => void; pending: boolean };
}) {
    const t = useTranslations('billing');

    const format = useFormatter();

    const planName = t(`plans.${billing.plan}.name`);

    const paid =
        billing.mode === 'on' &&
        isPaidPlan(billing.plan) &&
        billing.status !== null;

    const line = statusKey(billing, paid);

    const statusLine = t(`current.${line.key}`, {
        plan: planName,
        date: line.date
            ? format.dateTime(new Date(line.date), { dateStyle: 'medium' })
            : '',
    });

    return (
        <div className="ds-panel space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="hud-label">{t('current.title')}</p>
                    <p className="hud-sc text-2xl text-hud-accent-fg">
                        {planName}
                    </p>
                    <p className="text-sm text-hud-muted">{statusLine}</p>
                </div>
                {paid && (
                    <Button
                        variant="outline"
                        disabled={portal.pending}
                        onClick={portal.open}
                    >
                        {t('current.manage')}
                    </Button>
                )}
            </div>
            {billing.status === 'past_due' && (
                <FormAlert>{t('current.pastDue')}</FormAlert>
            )}
            {billing.limits.campaigns < UNLIMITED && (
                <p className="text-sm">
                    {t('current.usage', {
                        used: billing.usage.campaigns,
                        limit: billing.limits.campaigns,
                    })}
                </p>
            )}
        </div>
    );
}
