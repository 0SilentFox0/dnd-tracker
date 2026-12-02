'use client';

import { useTranslations } from 'next-intl';

import { HudChipTabs, HudPanel } from '@/components/hud/page';
import { TravelLog } from '@/components/world/travel/TravelLog';
import type { WorldPlayView } from '@/lib/hooks/world';

export function PlayJournal({
    campaignId,
    play,
}: {
    campaignId: string;
    play: WorldPlayView['play'];
}) {
    const t = useTranslations('world');

    return (
        <>
            {play.myHeroes.length > 0 ? (
                <HudPanel as="div">
                    <h2 className="mb-1 text-sm font-medium text-hud-ink">
                        {t('play.myHeroes')}
                    </h2>
                    <HudChipTabs
                        ariaLabel={t('play.myHeroes')}
                        items={play.myHeroes.map((h) => ({
                            key: h.id,
                            label: h.name,
                            active: false,
                            onSelect: () => play.focusHero(h),
                        }))}
                    />
                </HudPanel>
            ) : null}
            <HudPanel as="div" data-tour="world.journal">
                <h2 className="mb-1 text-sm font-medium text-hud-ink">
                    {t('travel.log')}
                </h2>
                <TravelLog campaignId={campaignId} />
            </HudPanel>
        </>
    );
}
