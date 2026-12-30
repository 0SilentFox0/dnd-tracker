import type { RichDoc } from '@/types/campaign/scenario';

export interface RuleCard {
    title: string;
    who?: string;
    gist: string;
    when?: string;
    steps?: string[];
    results?: { label: string; text: string }[];
    example?: string;
    exact?: string[];
    /** `exact` holds the engine's own formula, sent to the DM only */
    formula?: true;
    /** `steps` are facts about the thing, not actions */
    facts?: true;
    secret?: true;
}

export interface BookLoreChapter {
    id: string;
    title: string;
    doc: RichDoc;
}

export type BookSectionId =
    | 'lore'
    | 'system'
    | 'mechanics'
    | 'scales'
    | 'conditions'
    | 'magic'
    | 'settings';

export type BookSectionView = { id: BookSectionId; title: string } & (
    | { kind: 'cards'; cards: RuleCard[] }
    | { kind: 'lore'; chapters: BookLoreChapter[] }
);
