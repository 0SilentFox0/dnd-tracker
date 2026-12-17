'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Images } from 'lucide-react';

import { HeaderPillLink } from '@/components/campaigns/HeaderPillLink';
import { useWatchShow } from '@/lib/hooks/campaigns';
import { useActiveDemoTour } from '@/lib/onboarding/active-demo-tour';

const SHOW_ROUTE = /\/campaigns\/[^/]+\/(show|dm\/show)(\/|$)/;

export function WatchShowButton() {
    const { href } = useWatchShow();

    const t = useTranslations('common.header');

    const demoShowTour = useActiveDemoTour() === 'show';

    const onShowRoute = SHOW_ROUTE.test(usePathname() ?? '');

    // The show demo tour's last step points at this pill from the editor route.
    return (href && !onShowRoute) || demoShowTour ? (
        <HeaderPillLink
            href={href}
            icon={Images}
            label={t('watchShow').toUpperCase()}
            srLabel={t('watchShowAria')}
            data-tour="show.header"
        />
    ) : null;
}
