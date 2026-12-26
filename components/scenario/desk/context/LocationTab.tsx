'use client';

import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';

import type { SceneTabProps } from './types';

import { MarkerPlay } from '@/components/scenario/play/RowPlayControls';
import { ShowWorldControls } from '@/components/show/world/ShowWorldControls';
import type {
    ScenarioContent,
    ScenarioMarkerRef,
} from '@/types/campaign/scenario';

function sceneMarkers(content: ScenarioContent) {
    const markers = new Map<string, ScenarioMarkerRef>();

    for (const section of content.sections) {
        for (const marker of [
            section.marker,
            ...section.rows.map((r) => r.marker),
        ]) {
            if (marker)
                markers.set(`${marker.mapId}:${marker.markerId}`, marker);
        }
    }

    return [...markers];
}

export function LocationTab({ campaignId, page, play }: SceneTabProps) {
    const t = useTranslations('scenarioDesk.panel');

    const markers = sceneMarkers(page.content);

    return (
        <div className="sd-pane" data-pane="location">
            <section className="sd-panel">
                <h3 className="sd-cph">
                    <MapPin className="size-4" aria-hidden />
                    <span>{t('tabs.location')}</span>
                </h3>
                <div className="sd-cbody">
                    {markers.length === 0 ? (
                        <p className="sd-empty">{t('noMarkers')}</p>
                    ) : (
                        <ul className="sd-markers">
                            {markers.map(([key, marker]) => (
                                <li key={key}>
                                    <MarkerPlay
                                        campaignId={campaignId}
                                        marker={marker}
                                        play={play}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                    <ShowWorldControls
                        campaignId={campaignId}
                        show={play.lookup.show}
                        control={play.control}
                    />
                </div>
            </section>
        </div>
    );
}
