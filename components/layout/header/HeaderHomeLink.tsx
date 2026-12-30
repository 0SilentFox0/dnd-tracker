'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { BrandMark } from '@/components/landing/parts';

export function HeaderHomeLink() {
    const t = useTranslations('common.gameNavigation');

    return (
        <Link
            href="/campaigns"
            aria-label={t('campaigns')}
            className="flex size-11 shrink-0 items-center justify-center"
        >
            <BrandMark />
        </Link>
    );
}
