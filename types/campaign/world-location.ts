import type { PageFacts, PageField } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';
import type { MarkerKind, WorldMarker } from '@/types/campaign/world';

export type LocationField = PageField;

export type LocationFacts = PageFacts;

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

export type LocationSubjectKind = 'marker' | 'enemy';

export interface LocationSubjectRef {
    kind: LocationSubjectKind;
    id: string;
}

export type LocationMarkerRef = Pick<WorldMarker, 'id' | 'name' | 'icon'> & {
    kind?: MarkerKind;
    /** Defaults to a marker; an enemy pin is a DM-only page subject. */
    subjectKind?: LocationSubjectKind;
};
