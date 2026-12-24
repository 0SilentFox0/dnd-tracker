'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HudPanel } from '@/components/hud/page';

export function SummarySection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <HudPanel as="section" className="flex flex-col gap-2">
            <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                {title}
            </h2>
            {children}
        </HudPanel>
    );
}

/** The last line of a capped list */
export function SummaryMore({ count }: { count: number }) {
    const t = useTranslations('session.detail');

    return count > 0 ? (
        <li className="text-xs text-hud-muted">{t('more', { count })}</li>
    ) : null;
}
