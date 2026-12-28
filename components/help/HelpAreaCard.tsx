'use client';

import { useTranslations } from 'next-intl';

import { HelpAreaArt } from '@/components/help/HelpAreaArt';
import { ArtCard, ArtCardFooter } from '@/components/hud/ArtCard';
import { HudPill } from '@/components/hud/page';
import { useHelpHref } from '@/lib/hooks/help';
import type { HelpArea } from '@/lib/onboarding/types';

export function HelpAreaCard({
    area,
    count,
    hint,
}: {
    area: HelpArea;
    count: number;
    hint: string;
}) {
    const t = useTranslations('common.helpSearch');

    const href = useHelpHref(undefined, undefined, area);

    return (
        <ArtCard
            href={href}
            art={
                <HelpAreaArt
                    area={area}
                    sizes="(min-width: 1280px) 180px, (min-width: 768px) 23vw, 46vw"
                    className="w-[46%]"
                />
            }
            title={t(`areas.${area}`)}
            hint={hint}
            footer={
                <ArtCardFooter>
                    <HudPill className="rounded-full">
                        {t('articleCount', { count })}
                    </HudPill>
                </ArtCardFooter>
            }
        />
    );
}
