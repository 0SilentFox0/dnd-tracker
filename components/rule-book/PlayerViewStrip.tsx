'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';

export function PlayerViewStrip({
    campaignId,
    chapter,
    noLore,
}: {
    campaignId: string;
    chapter?: string;
    noLore: boolean;
}) {
    const t = useTranslations('ruleBook.screen.playerView');

    const back = new URLSearchParams({
        section: 'lore',
        ...(chapter && { chapter }),
    });

    return (
        <div className="rb-strip ds-panel flex items-center justify-center gap-3 rounded-lg px-3 py-1 text-sm text-hud-ink">
            <p className="min-w-0">
                {noLore ? (
                    t('empty')
                ) : (
                    <>
                        <span className="hidden sm:inline">{t('text')}</span>
                        <span className="sm:hidden">{t('short')}</span>
                    </>
                )}
            </p>
            <Link
                href={`/campaigns/${campaignId}/dm/rules/world?${back}`}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
                {t('back')}
            </Link>
        </div>
    );
}
