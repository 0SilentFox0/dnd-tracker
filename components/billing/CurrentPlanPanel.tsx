import { useFormatter, useTranslations } from 'next-intl';

import { FormAlert } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { UNLIMITED } from '@/lib/constants/plans';
import { isPaidPlan } from '@/lib/utils/billing/plan-display';
import type { BillingState } from '@/types/billing';

export function CurrentPlanPanel({
    billing,
    portal,
}: {
    billing: BillingState;
    portal: { open: () => void; pending: boolean };
}) {
    const t = useTranslations('billing');

    const format = useFormatter();

    const date = billing.currentPeriodEnd
        ? format.dateTime(new Date(billing.currentPeriodEnd), {
              dateStyle: 'medium',
          })
        : '';

    const paid =
        billing.mode === 'on' &&
        isPaidPlan(billing.plan) &&
        billing.status !== null;

    const granted =
        billing.source === 'grant' && billing.grant
            ? billing.grant.expiresAt
                ? t('current.grantedUntil', {
                      plan: t(`plans.${billing.plan}.name`),
                      date: format.dateTime(new Date(billing.grant.expiresAt), {
                          dateStyle: 'medium',
                      }),
                  })
                : t('current.grantedForever', {
                      plan: t(`plans.${billing.plan}.name`),
                  })
            : null;

    const statusLine =
        billing.source === 'admin'
        ? t('current.admin')
        : granted
          ? granted
          : billing.mode === 'off'
          ? t('current.open')
          : !paid
          ? t('current.free')
          : billing.cancelAtPeriodEnd
            ? t('current.cancelsOn', { date })
            : billing.status === 'trialing'
              ? t('current.trialing', { date })
              : t('current.active', { date });

    return (
        <div className="ds-panel space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="hud-label">{t('current.title')}</p>
                    <p className="hud-sc text-2xl text-hud-accent-fg">
                        {t(`plans.${billing.plan}.name`)}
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
