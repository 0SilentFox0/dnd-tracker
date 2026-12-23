'use client';

import { useTranslations } from 'next-intl';

import { type ScenarioPlay, useScreenChange } from '@/lib/hooks/scenario';

export function ScreenAnnouncer({ play }: { play: ScenarioPlay }) {
    const tp = useTranslations('scenario.play');

    const t = useTranslations('show');

    const tw = useTranslations('world.show');

    const td = useTranslations('scenarioDesk.panel');

    const { show } = play.lookup;

    const changed = useScreenChange(show, play.loaded);

    const name = () => {
        if (show?.curtain) return t('deckStrip.cover');

        if (show?.battle) return show.battle.name;

        if (show?.world) return tw('map');

        if (show?.slide) return show.slide.title || t('slideBare');

        return td('idle');
    };

    return (
        <p className="sr-only" aria-live="polite" data-testid="screen-announcer">
            {changed && `${tp('onScreen').replace(/^●\s*/, '')}: ${name()}`}
        </p>
    );
}
