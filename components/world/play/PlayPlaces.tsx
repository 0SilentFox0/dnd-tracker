'use client';

import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { HudButton } from '@/components/hud';
import { WorldJourneyHud } from '@/components/world/nav/WorldJourneyHud';
import type { WorldPlayView } from '@/lib/hooks/world';
import { parentMapOf } from '@/lib/utils/world/parent-map';
import type { WorldView } from '@/types/campaign/world';

export function PlayPlaces({
    view,
    play,
    onJournal,
}: {
    view: WorldView;
    play: WorldPlayView['play'];
    onJournal(): void;
}) {
    const t = useTranslations('world');

    return (
        <InHudHost id="places">
            <WorldJourneyHud
                places={{
                    markers: play.styledMarkers,
                    maps: view.maps,
                    hidden: play.layers.hidden,
                    selectedId: play.selectedMarker?.id,
                    parent: parentMapOf(view.map, view.maps),
                }}
                actions={{
                    pickMarker: play.pickPlace,
                    openMap: play.openMap,
                    openTree: () => play.tree.set(true),
                }}
                sections={
                    <HudButton
                        data-tour="world.journal-open"
                        className="world-journey-icon"
                        aria-label={t('play.journal')}
                        title={t('play.journal')}
                        onClick={onJournal}
                    >
                        <BookOpen aria-hidden className="size-4 shrink-0" />
                    </HudButton>
                }
            />
        </InHudHost>
    );
}
