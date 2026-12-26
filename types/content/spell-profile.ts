import type { PageFacts } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';

export interface SpellProfile {
    spellId: string;
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
    /** 0 = no row yet */
    version: number;
}

export type SpellProfileValues = Pick<SpellProfile, 'lore' | 'facts' | 'gallery'>;

export type SpellProfileUpdate = Partial<SpellProfileValues> & {
    expectedVersion: number;
};

export interface SpellProfileResponse {
    profile: SpellProfile;
    canEdit: boolean;
}
