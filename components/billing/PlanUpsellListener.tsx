'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useConfirm } from '@/lib/hooks/common';
import { PLAN_UPSELL_EVENT, SUBSCRIPTION_HREF } from '@/lib/utils/billing/upsell';

export function PlanUpsellListener() {
    const t = useTranslations('common');

    const confirm = useConfirm();

    const router = useRouter();

    useEffect(() => {
        let open = false;

        const onUpsell = (event: Event) => {
            if (open) return;

            open = true;

            void confirm({
                title: t('planUpsell.title'),
                description: (event as CustomEvent<string>).detail,
                confirmLabel: t('planUpsell.seePlans'),
                cancelLabel: t('planUpsell.close'),
            })
                .then((ok) => {
                    if (ok) router.push(SUBSCRIPTION_HREF);
                })
                .finally(() => {
                    open = false;
                });
        };

        window.addEventListener(PLAN_UPSELL_EVENT, onUpsell);

        return () => window.removeEventListener(PLAN_UPSELL_EVENT, onUpsell);
    }, [confirm, router, t]);

    return null;
}
