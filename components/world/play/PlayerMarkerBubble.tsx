'use client';

import { useState } from 'react';

import { LocationPagePanel } from '@/components/world/location/LocationPagePanel';
import { MarkerBubble } from '@/components/world/nav/MarkerBubble';
import type { WorldMarker } from '@/types/campaign/world';

interface PlayerMarkerBubbleProps {
    campaignId: string;
    marker: WorldMarker;
    actions: { onMore(): void; onOpenMap?(): void; onClose(): void };
    embedded?: boolean;
}

export function PlayerMarkerBubble({
    campaignId,
    marker,
    actions,
    embedded,
}: PlayerMarkerBubbleProps) {
    const [pageOpen, setPageOpen] = useState(false);

    return (
        <>
            <MarkerBubble
                marker={marker}
                actions={{ ...actions, onOpenPage: () => setPageOpen(true) }}
                embedded={embedded}
            />
            <LocationPagePanel
                campaignId={campaignId}
                marker={marker}
                open={pageOpen}
                onOpenChange={setPageOpen}
            />
        </>
    );
}
