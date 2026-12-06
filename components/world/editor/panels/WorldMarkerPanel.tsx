'use client';

import { useTranslations } from 'next-intl';

import { markerIcon } from '../marker-icon-options';
import { useWorldEditorContext } from '../WorldEditorContext';
import { MarkerNotesTab, MarkerSettingsTab } from './MarkerPageTabs';
import { WorldPanelHeader } from './WorldPanelHeader';

import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import type { WorldMarker } from '@/types/world';

export function WorldMarkerPanel() {
    const { detail, selectedId } = useWorldEditorContext();

    const marker = detail?.markers.find((m) => m.id === selectedId);

    return marker ? <MarkerForm key={marker.id} marker={marker} /> : null;
}

function MarkerForm({ marker }: { marker: WorldMarker }) {
    const { detail } = useWorldEditorContext();

    const t = useTranslations('world');

    const layer = detail?.layers?.find((l) => l.id === marker.layerId);

    const HeaderIcon = markerIcon({
        ...marker,
        icon: marker.icon ?? layer?.icon ?? null,
    });

    const sheet = !useMediaQuery(DESKTOP_QUERY);

    return (
        <div>
            <WorldPanelHeader
                badge={
                    <HeaderIcon
                        className="size-5 text-[var(--palette-primary-foreground,#2a1d05)]"
                        aria-hidden
                    />
                }
                title={marker.name}
                hideTitle={sheet}
                subtitle={t('editor.markerSubtitle', {
                    shape: t(`shape.${marker.kind}`),
                    map: detail?.map.name ?? '',
                })}
            />
            <MarkerNotesTab marker={marker} />
            <MarkerSettingsTab marker={marker} />
        </div>
    );
}
