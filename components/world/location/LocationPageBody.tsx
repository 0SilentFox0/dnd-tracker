'use client';

import { useId, useState } from 'react';

import { LocationBanner } from './LocationBanner';
import { LocationSaveStatus } from './LocationSaveStatus';
import { LocationTabPanel } from './LocationTabPanel';
import { LocationTabs } from './LocationTabs';

import { QueryState } from '@/components/common/states';
import { useLocationPage, useLocationPageDraft } from '@/lib/hooks/world';
import { visibleLocationTabs } from '@/lib/utils/world/location-tabs';
import type {
    LocationDmTabs,
    LocationMarkerRef,
    LocationPageResponse,
    LocationTab,
} from '@/types/world-location';

type Actions = { onOpenMarker: (marker: LocationMarkerRef) => void };

type DmTabs = LocationDmTabs | undefined;

function LocationPageEditor({
    campaignId,
    marker,
    response,
    actions,
    dm,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    response: LocationPageResponse;
    actions: Actions;
    dm: DmTabs;
}) {
    const idBase = useId();

    const [selected, setTab] = useState<LocationTab>('lore');

    const {
        values,
        edit,
        status,
        actions: draftActions,
    } = useLocationPageDraft({
        campaignId,
        markerId: marker.id,
        enemy: marker.enemy,
        response,
    });

    const editable = !status.readOnly;

    const tabs = visibleLocationTabs({
        canEdit: response.canEdit,
        facts: values.facts,
        inside: values.inside,
        collected: response.collected,
        dm: !!dm,
    });

    const tab = tabs.includes(selected) ? selected : 'lore';

    return (
        <div>
            <LocationBanner
                campaignId={campaignId}
                marker={marker}
                page={{ bannerUrl: values.bannerUrl, kind: values.kind }}
                onBanner={
                    editable ? (bannerUrl) => edit({ bannerUrl }) : undefined
                }
            />
            <LocationTabs
                idBase={idBase}
                active={tab}
                tabs={tabs}
                onSelect={setTab}
            />
            <div className="space-y-4 px-5 pt-7 pb-4">
                <LocationTabPanel
                    campaignId={campaignId}
                    idBase={idBase}
                    tab={tab}
                    marker={marker}
                    draft={{ values, edit: editable ? edit : undefined }}
                    collected={response.collected}
                    actions={actions}
                    dm={dm}
                />
                <LocationSaveStatus
                    status={status}
                    reload={() => void draftActions.reload()}
                />
            </div>
        </div>
    );
}

export function LocationPageBody({
    campaignId,
    marker,
    actions,
    dm,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    actions: Actions;
    dm?: DmTabs;
}) {
    const query = useLocationPage(campaignId, marker.id, marker.enemy);

    return (
        <QueryState query={query}>
            {(response) => (
                <LocationPageEditor
                    campaignId={campaignId}
                    marker={marker}
                    response={response}
                    actions={actions}
                    dm={response.canEdit ? dm : undefined}
                />
            )}
        </QueryState>
    );
}
