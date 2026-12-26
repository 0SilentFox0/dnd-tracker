'use client';

import { MarkerNotesTab, MarkerSettingsTab } from './panels/MarkerPageTabs';
import { useWorldEditorContext } from './WorldEditorContext';

import { LocationPagePanel } from '@/components/world/location/LocationPagePanel';
import type { WorldMarker } from '@/types/campaign/world';

export function DmLocationPage({
    marker,
    open,
    onOpenChange,
}: {
    marker: WorldMarker;
    open: boolean;
    onOpenChange(open: boolean): void;
}) {
    const { campaignId } = useWorldEditorContext();

    return (
        <LocationPagePanel
            campaignId={campaignId}
            marker={marker}
            open={open}
            onOpenChange={onOpenChange}
            dm={{
                notes: <MarkerNotesTab marker={marker} />,
                settings: <MarkerSettingsTab marker={marker} />,
            }}
        />
    );
}
