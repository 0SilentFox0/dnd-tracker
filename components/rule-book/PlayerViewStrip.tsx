'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';

export function PlayerViewStrip({
    campaignId,
    place,
    noLore,
}: {
    campaignId: string;
    place: { section: string; chapter?: string };
    noLore: boolean;
}) {
    const t = useTranslations('ruleBook.screen.playerView');

    const [seen, setSeen] = useState<string>();

    const inLore = place.section === 'lore';

    if (inLore && place.chapter && place.chapter !== seen)
        setSeen(place.chapter);

    // other sections keep the way back to the chapter last read
    const chapter = inLore ? place.chapter : seen;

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
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
                <ArrowLeft aria-hidden />
                {t('back')}
            </Link>
        </div>
    );
}
