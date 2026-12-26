'use client';

import { useTranslations } from 'next-intl';

import { markerIcon } from '../marker-icon-options';
import { useWorldEditorContext } from '../WorldEditorContext';
import { MarkerNotesTab } from './MarkerPageTabs';
import {
    MarkerBasicSection,
    MarkerChildMapSection,
    MarkerDeleteButton,
} from './MarkerSections';
import { WorldPanelHeader } from './WorldPanelHeader';

import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import type { WorldMarker } from '@/types/campaign/world';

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
        <div className="world-settings">
            <WorldPanelHeader
                badge={
                    <HeaderIcon
                        className="size-6 text-[var(--palette-primary-foreground,#2a1d05)]"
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
            <MarkerBasicSection marker={marker} />
            <MarkerNotesTab marker={marker} />
            <MarkerChildMapSection marker={marker} />
            <MarkerDeleteButton marker={marker} />
        </div>
    );
}
