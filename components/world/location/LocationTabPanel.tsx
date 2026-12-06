'use client';

import { LocationFactsTab } from './facts/LocationFactsTab';
import { LocationInsideTab } from './inside/LocationInsideTab';
import { LocationLoreTab } from './LocationLoreTab';
import { locationTabId, locationTabPanelId } from './LocationTabs';

import type { LocationDraftValues } from '@/lib/hooks/world';
import type {
    LocationCollected,
    LocationMarkerRef,
    LocationTab,
} from '@/types/world-location';

function TabContent({
    campaignId,
    tab,
    marker,
    draft,
    collected,
    actions,
}: {
    campaignId: string;
    tab: LocationTab;
    marker: LocationMarkerRef;
    draft: {
        values: LocationDraftValues;
        edit?: (patch: Partial<LocationDraftValues>) => void;
    };
    collected: LocationCollected;
    actions: { onOpenMarker: (marker: LocationMarkerRef) => void };
}) {
    const { values, edit } = draft;

    if (tab === 'facts')
        return (
            <LocationFactsTab
                campaignId={campaignId}
                marker={marker}
                facts={values.facts}
                edit={
                    edit && {
                        kind: values.kind,
                        onChange: (facts) => edit({ facts }),
                        onKind: (kind) => edit({ kind }),
                    }
                }
            />
        );

    if (tab === 'inside')
        return (
            <LocationInsideTab
                campaignId={campaignId}
                inside={values.inside}
                collected={collected}
                actions={actions}
                onChange={edit && ((inside) => edit({ inside }))}
                dm={edit && { values, edit }}
            />
        );

    return (
        <LocationLoreTab
            campaignId={campaignId}
            doc={values.lore}
            gallery={{
                urls: values.gallery,
                onChange: edit && ((gallery) => edit({ gallery })),
            }}
            onChange={edit && ((lore) => edit({ lore }))}
        />
    );
}

export function LocationTabPanel(props: Parameters<typeof TabContent>[0]) {
    return (
        <div
            role="tabpanel"
            id={locationTabPanelId(props.tab)}
            aria-labelledby={locationTabId(props.tab)}
        >
            <TabContent {...props} />
        </div>
    );
}
