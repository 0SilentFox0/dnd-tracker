'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { isFullBleedRoute } from '@/components/layout/game-shell-route';
import { Button } from '@/components/ui/button';
import { useConfirm, useNotify } from '@/lib/hooks/common';
import { useResetDemo } from '@/lib/hooks/demo';

export function DemoBanner({ campaignId }: { campaignId: string }) {
    const t = useTranslations('demoTours.banner');

    const confirm = useConfirm();

    const notify = useNotify();

    const reset = useResetDemo(campaignId);

    const pathname = usePathname();

    const onReset = async () => {
        const done = await confirm({
            title: t('confirmTitle'),
            description: t('confirmDescription'),
            confirmLabel: t('confirm'),
            destructive: true,
            onConfirm: () =>
                reset.mutateAsync().catch(() => {
                    throw new Error(t('error'));
                }),
        });

        if (done) void notify(t('success'));
    };

    if (isFullBleedRoute(pathname)) return null;

    return (
        <div
            role="note"
            data-demo-banner
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hud-faint-deco px-4 py-2 text-sm"
        >
            <p className="text-[var(--hud-muted)]">
                <span className="text-[var(--ink)]">{t('title')}</span>{' '}
                {t('description')}
            </p>
            <Button
                size="sm"
                variant="outline"
                data-tour="demo.reset"
                disabled={reset.isPending}
                onClick={onReset}
            >
                {t('reset')}
            </Button>
        </div>
    );
}
