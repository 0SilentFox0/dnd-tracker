'use client';

import { useId, useMemo, useState } from 'react';

import { LocationBanner } from './LocationBanner';
import { LocationTabPanel } from './LocationTabPanel';
import { LocationTabs } from './LocationTabs';
import type { LocationDmTabs } from './types';

import { QueryState } from '@/components/common/states';
import { DraftSaveStatus } from '@/components/rich-page/DraftSaveStatus';
import { useLocationPage, useLocationPageDraft } from '@/lib/hooks/world';
import { visibleLocationTabs } from '@/lib/utils/world/location/tabs';
import type {
    LocationMarkerRef,
    LocationPageResponse,
    LocationSubjectRef,
    LocationTab,
} from '@/types/campaign/world-location';

type Actions = { onOpenMarker: (marker: LocationMarkerRef) => void };

type DmTabs = LocationDmTabs | undefined;

function LocationPageEditor({
    campaignId,
    marker,
    subject,
    response,
    actions,
    dm,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    subject: LocationSubjectRef;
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
        subject,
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
                shownInJourney={subject.kind === 'marker'}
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
                    tab={{ id: tab, idBase }}
                    marker={marker}
                    draft={{ values, edit: editable ? edit : undefined }}
                    collected={response.collected}
                    actions={actions}
                    dm={dm}
                />
                <DraftSaveStatus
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
    const subject = useMemo(
        () => ({ kind: marker.subjectKind ?? 'marker', id: marker.id }),
        [marker.subjectKind, marker.id]
    );

    const query = useLocationPage(campaignId, subject);

    return (
        <QueryState query={query}>
            {(response) => (
                <LocationPageEditor
                    campaignId={campaignId}
                    marker={marker}
                    subject={subject}
                    response={response}
                    actions={actions}
                    dm={response.canEdit ? dm : undefined}
                />
            )}
        </QueryState>
    );
}
