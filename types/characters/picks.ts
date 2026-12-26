/** What the stored picks columns of a hero hold, and the kit a build grants; what a pick means is the system's */

// alias: an interface is not assignable to a JSON column
export type ChoicePick = {
    id: string;
    picks?: Picks;
};

export type Picks = Record<string, ChoicePick[]>;

export interface CharacterFeat {
    id: string;
    picks?: Picks;
    source: 'origin' | 'dm';
}

export interface StartingKit {
    items: { artifact: string; quantity: number }[];
    gp: number;
}

export interface StartingKitResult {
    kitSkipped?: string[];
}

export interface BackgroundSelection {
    backgroundId: string | null;
    backgroundChoices: Picks;
    backgroundFeatPicks: Picks;
}
