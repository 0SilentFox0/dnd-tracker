'use client';

import { useState } from 'react';

import { DmLocationPage } from './DmLocationPage';
import { useEditorMarkerFields } from './use-editor-fields';
import { useWorldEditorContext } from './WorldEditorContext';

import { MarkerBubble } from '@/components/world/nav/MarkerBubble';
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/hooks/common';
import type { WorldMarker } from '@/types/campaign/world';

interface DmMarkerBubbleProps {
    marker: WorldMarker;
    actions: { onClose(): void };
}

export function DmMarkerBubble({ marker, actions }: DmMarkerBubbleProps) {
    const { detail } = useWorldEditorContext();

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
            <DmLocationPage
                marker={marker}
                open={pageOpen}
                onOpenChange={setPageOpen}
            />
        </>
    );
}
