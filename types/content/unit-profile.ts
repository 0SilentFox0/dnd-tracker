import type { PageFacts } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';

export interface UnitProfile {
    unitId: string;
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
    /** 0 = no row yet */
    version: number;
}

export type UnitProfileValues = Pick<UnitProfile, 'lore' | 'facts' | 'gallery'>;

export type UnitProfileUpdate = Partial<UnitProfileValues> & {
    expectedVersion: number;
};

export interface UnitProfileResponse {
    profile: UnitProfile;
    canEdit: boolean;
}
