import type { Ability } from '@/types/abilities';

/** The system reads the rest of its own prerequisite keys */
export type FeatEntryPrerequisite = {
    level?: number;
    text?: string;
    [key: string]: unknown;
};

/** A row of the feat library, whatever its base calls it */
export interface FeatEntry {
    id: string;
    name: string;
    icon: string | null;
    /** A `featTypes` word of a system */
    type: string;
    prerequisite: FeatEntryPrerequisite;
    repeatable: boolean;
    xpCost?: number | null;
    maxRank?: number | null;
    description: string | null;
    abilities: Ability[];
    /** What the talent asks to pick; only its system reads it */
    choices: unknown[];
}

export type FeatEntryForm = Omit<FeatEntry, 'id'>;
