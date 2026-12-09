import type { PageFacts } from '@/types/rich-page';
import type { RichDoc } from '@/types/scenario';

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
