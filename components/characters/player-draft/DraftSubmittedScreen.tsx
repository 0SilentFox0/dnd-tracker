'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';

export function DraftSubmittedScreen({ campaignId }: { campaignId: string }) {
    const t = useTranslations('characterQuiz');

    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => heading.current?.focus(), []);

    return (
        <HudPanel className="flex flex-col items-center gap-3 py-8 text-center">
            <h2
                ref={heading}
                tabIndex={-1}
                className="hud-sc text-2xl text-hud-ink outline-none"
            >
                {t('submitted.title')}
            </h2>
            <p className="max-w-prose text-hud-muted">{t('submitted.body')}</p>
            <Button asChild>
                <Link href={`/campaigns/${campaignId}/character`}>
                    {t('submitted.toHero')}
                </Link>
            </Button>
        </HudPanel>
    );
}
