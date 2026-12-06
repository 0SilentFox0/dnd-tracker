'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useConfirm, useNotify } from '@/lib/hooks/common';
import { useResetDemo } from '@/lib/hooks/demo';

export function DemoBanner({ campaignId }: { campaignId: string }) {
    const t = useTranslations('demoTours.banner');

    const confirm = useConfirm();

    const notify = useNotify();

    const reset = useResetDemo(campaignId);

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

    return (
        <div
            role="note"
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
