'use client';

import { LocationFactsTab } from './facts/LocationFactsTab';
import { LocationInsideTab } from './inside/LocationInsideTab';
import { LocationLoreTab } from './LocationLoreTab';
import { locationTabId, locationTabPanelId } from './LocationTabs';
import type { LocationDmTabs } from './types';

import type { LocationDraftValues } from '@/lib/hooks/world';
import type {
    LocationCollected,
    LocationMarkerRef,
    LocationTab,
} from '@/types/campaign/world-location';

interface LocationTabPanelProps {
    campaignId: string;
    tab: { id: LocationTab; idBase: string };
    marker: LocationMarkerRef;
    draft: {
        values: LocationDraftValues;
        edit?: (patch: Partial<LocationDraftValues>) => void;
    };
    collected: LocationCollected;
    actions: { onOpenMarker: (marker: LocationMarkerRef) => void };
    dm?: LocationDmTabs;
}

function TabContent({
    campaignId,
    tab: { id: tab },
    marker,
    draft,
    collected,
    actions,
    dm,
}: LocationTabPanelProps) {
    const { values, edit } = draft;

    if (dm && tab === 'notes') return dm.notes;

    if (dm && tab === 'settings') return dm.settings;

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

export function LocationTabPanel(props: LocationTabPanelProps) {
    return (
        <div
            key={props.tab.id}
            className="animate-[tab-panel-in_180ms_var(--ease-out)] motion-reduce:animate-none"
            role="tabpanel"
            id={locationTabPanelId(props.tab.idBase, props.tab.id)}
            aria-labelledby={locationTabId(props.tab.idBase, props.tab.id)}
        >
            <TabContent {...props} />
        </div>
    );
}
