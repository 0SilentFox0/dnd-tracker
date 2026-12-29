import type { LORE_TEMPLATES } from '@/lib/constants/campaign/lore';
import type { RichDoc } from '@/types/campaign/scenario';

export type LoreTemplate = (typeof LORE_TEMPLATES)[number];

export interface LoreChapter {
    id: string;
    template?: LoreTemplate;
    /** Empty only on a template chapter nobody renamed: its title is translated for the reader */
    title: string;
    doc: RichDoc;
}

export interface CampaignLore {
    chapters: LoreChapter[];
    version: number;
}

export interface CampaignLoreUpdate {
    expectedVersion: number;
    chapters: LoreChapter[];
}
