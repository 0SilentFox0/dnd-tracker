import type { ReactNode } from 'react';

import type { RichDoc } from '@/types/scenario';
import type { MarkerKind, WorldMarker } from '@/types/world';

export interface LocationField {
    key: string;
    value: string;
}

export interface LocationFacts {
    tags: string[];
    fields: LocationField[];
    text: RichDoc;
}

export interface LocationPage {
    markerId: string;
    bannerUrl: string | null;
    gallery: string[];
    kind: string | null;
    lore: RichDoc;
    facts: LocationFacts;
    inside: RichDoc;
    battleIds: string[];
    trackIds: string[];
    version: number;
}

export type LocationPageForPlayer = Omit<
    LocationPage,
    'battleIds' | 'trackIds'
>;

export type LocationPageUpdate = Partial<
    Pick<
        LocationPage,
        | 'bannerUrl'
        | 'gallery'
        | 'kind'
        | 'lore'
        | 'facts'
        | 'inside'
        | 'battleIds'
        | 'trackIds'
    >
> & { expectedVersion: number };

export interface LocationInsideItem {
    id: string;
    name: string;
    icon: string | null;
}

export interface LocationCollected {
    childMap: { id: string; name: string } | null;
    markers: (LocationInsideItem & { kind: MarkerKind })[];
    quests: {
        id: string;
        title: string;
        status: 'active' | 'completed' | 'failed';
    }[];
    /** DM only: absent for players. */
    enemies?: LocationInsideItem[];
    /** DM only: absent for players. */
    scenes?: { pageId: string; title: string; sectionIds: string[] }[];
}

export interface LocationPageResponse {
    page: LocationPage | LocationPageForPlayer;
    canEdit: boolean;
    collected: LocationCollected;
}

export type LocationPageSaveResponse = Omit<LocationPageResponse, 'collected'>;

export type LocationTab = 'lore' | 'facts' | 'inside' | 'notes' | 'settings';

/** DM-only tab content injected by the editor; absent for players and nested pages. */
export interface LocationDmTabs {
    notes: ReactNode;
    settings: ReactNode;
}

export type LocationMarkerRef = Pick<WorldMarker, 'id' | 'name' | 'icon'> & {
    kind?: MarkerKind;
    /** The id is a DM-only enemy pin, not a marker. */
    enemy?: boolean;
};
