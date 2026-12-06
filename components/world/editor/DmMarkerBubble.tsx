'use client';

import { useState } from 'react';

import {
    MarkerNotesTab,
    MarkerSettingsTab,
} from './panels/MarkerPageTabs';
import { useEditorMarkerFields } from './use-editor-fields';
import { useWorldEditorContext } from './WorldEditorContext';

import { LocationPagePanel } from '@/components/world/location/LocationPagePanel';
import { MarkerBubble } from '@/components/world/nav/MarkerBubble';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import type { WorldMarker } from '@/types/world';

interface DmMarkerBubbleProps {
    marker: WorldMarker;
    actions: { onClose(): void };
}

export function DmMarkerBubble({ marker, actions }: DmMarkerBubbleProps) {
    const { campaignId, detail } = useWorldEditorContext();

    const [pageOpen, setPageOpen] = useState(false);

    const onMap = useMediaQuery(DESKTOP_QUERY);

    const m = useEditorMarkerFields(marker);

    const layer = detail?.layers?.find((l) => l.id === marker.layerId);

    const shown = { ...marker, icon: marker.icon ?? layer?.icon ?? null };

    return (
        <>
            <MarkerBubble
                marker={shown}
                actions={{
                    ...actions,
                    onOpenPage: () => setPageOpen(true),
                    onDelete: () => void m.remove(),
                    onOpenMap: marker.childMapId
                        ? () => m.openMap(marker.childMapId)
                        : undefined,
                }}
                embedded={!onMap}
            />
            <LocationPagePanel
                campaignId={campaignId}
                marker={marker}
                open={pageOpen}
                onOpenChange={setPageOpen}
                dm={{
                    notes: <MarkerNotesTab marker={marker} />,
                    settings: <MarkerSettingsTab marker={marker} />,
                }}
            />
        </>
    );
}
