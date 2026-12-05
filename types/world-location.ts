import type { RichDoc } from '@/types/scenario';

export interface LocationField {
    key: string;
    value: string;
}

export interface LocationFacts {
    tags: string[];
    fields: LocationField[];
    text: RichDoc;
}

export interface LocationRollTable {
    id: string;
    title: string;
    rows: string[];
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
    rollTables: LocationRollTable[];
    version: number;
}

export type LocationPageForPlayer = Omit<
    LocationPage,
    'battleIds' | 'trackIds' | 'rollTables'
>;

export type LocationPageUpdate = Partial<
    Pick<LocationPage, 'bannerUrl' | 'kind' | 'lore' | 'facts' | 'inside'>
> & { expectedVersion: number };

export interface LocationPageResponse {
    page: LocationPage | LocationPageForPlayer;
    canEdit: boolean;
}
