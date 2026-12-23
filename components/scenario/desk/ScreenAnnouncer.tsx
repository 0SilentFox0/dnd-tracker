'use client';

import { useTranslations } from 'next-intl';

import { type ScenarioPlay, useScreenChange } from '@/lib/hooks/scenario';
import { useDeck } from '@/lib/hooks/show';

export function ScreenAnnouncer({
    campaignId,
    play,
}: {
    campaignId: string;
    play: ScenarioPlay;
}) {
    const tp = useTranslations('scenario.play');

    const t = useTranslations('show');

    const tw = useTranslations('world.show');

    const td = useTranslations('scenarioDesk.panel');

    const { show } = play.lookup;

    const changed = useScreenChange(show, play.loaded);

    // cache only: the panel loads the deck, the announcer must not add a request
    const { data: deck } = useDeck(campaignId, show?.deckId ?? null, {
        enabled: false,
    });

    const name = () => {
        if (show?.curtain) return t('deckStrip.cover');

        if (show?.battle) return show.battle.name;

        if (show?.world) return tw('map');

        if (!show?.slide) return td('idle');

        if (show.slide.title) return show.slide.title;

        const at = deck?.slides.findIndex((s) => s.id === show.slide?.id) ?? -1;

        return at < 0 ? t('slideBare') : t('slide', { index: at + 1 });
    };

    return (
        <p className="sr-only" aria-live="polite" data-testid="screen-announcer">
            {/* a new node per screen: two nameless slides read the same */}
            {changed && (
                <span key={changed}>
                    {`${tp('onScreen').replace(/^●\s*/, '')}: ${name()}`}
                </span>
            )}
        </p>
    );
}
