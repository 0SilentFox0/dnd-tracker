'use client';

import { useState } from 'react';

import { LocationBanner } from './LocationBanner';
import { LocationLoreTab } from './LocationLoreTab';
import { LocationSaveStatus } from './LocationSaveStatus';
import { type LocationTab, LocationTabs } from './LocationTabs';

import { QueryState } from '@/components/common/states';
import { useLocationPage, useLocationPageDraft } from '@/lib/hooks/world';
import type { WorldMarker } from '@/types/world';
import type { LocationPageResponse } from '@/types/world-location';

type Marker = Pick<WorldMarker, 'id' | 'name' | 'icon'>;

function LocationPageEditor({
    campaignId,
    marker,
    response,
}: {
    campaignId: string;
    marker: Marker;
    response: LocationPageResponse;
}) {
    const [tab, setTab] = useState<LocationTab>('lore');

    const { values, edit, status, actions } = useLocationPageDraft({
        campaignId,
        markerId: marker.id,
        response,
    });

    return (
        <div className="space-y-3">
            <LocationBanner
                campaignId={campaignId}
                marker={marker}
                bannerUrl={values.bannerUrl}
                onBanner={
                    status.readOnly
                        ? undefined
                        : (bannerUrl) => edit({ bannerUrl })
                }
            />
            <LocationTabs active={tab} onSelect={setTab} />
            {tab === 'lore' ? (
                <LocationLoreTab
                    campaignId={campaignId}
                    doc={values.lore}
                    onChange={
                        status.readOnly ? undefined : (lore) => edit({ lore })
                    }
                />
            ) : null}
            <LocationSaveStatus
                status={status}
                reload={() => void actions.reload()}
            />
        </div>
    );
}

export function LocationPageBody({
    campaignId,
    marker,
}: {
    campaignId: string;
    marker: Marker;
}) {
    const query = useLocationPage(campaignId, marker.id);

    return (
        <QueryState query={query}>
            {(response) => (
                <LocationPageEditor
                    campaignId={campaignId}
                    marker={marker}
                    response={response}
                />
            )}
        </QueryState>
    );
}
