import type { BackgroundData } from '@/types/backgrounds';
import type {
    CharacterFeat,
    Choice,
    ChoiceOwner,
    ChoicePick,
    ChoiceRace,
    FeatData,
    Picks,
    SpellRef,
} from '@/types/choices';
import type {
    CharacterClassEntry,
    ClassColumn,
    GameClassData,
} from '@/types/classes';

/** Library rows the picks of a hero point at */
export interface ChoiceRefs {
    backgroundsById?: Readonly<Record<string, BackgroundData>>;
    race: ChoiceRace | null;
    classesById: Readonly<Record<string, GameClassData>>;
    featsById: Readonly<Record<string, FeatData>>;
    spellsById: Readonly<Record<string, SpellRef>>;
}

export type WalkRefs = Pick<
    ChoiceRefs,
    'race' | 'classesById' | 'featsById' | 'backgroundsById'
>;

export interface ChoiceWalkState {
    raceChoices: Picks;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    classes: readonly CharacterClassEntry[];
    feats: readonly CharacterFeat[];
}

/** One source of choices with what the hero picked from it; the system of the campaign lists them */
export interface ChoiceOwnerVisit {
    choiceOwner: ChoiceOwner;
    defs: readonly Choice[];
    picks: Picks;
    level: number;
    columns: readonly ClassColumn[];
    /** what a spell choice up to `slots` reaches */
    maxSlotLevel?: number;
    /** state path (`raceChoices`, `classes.<id>`, `feats.<i>`) */
    path: string;
    /** grant/ability source path (`race`, `class:<id>`, `feat:<i>`) */
    legacyPath: string;
}

export interface PickVisit {
    choice: Choice;
    picks: ChoicePick[];
    open: boolean;
    target: number;
    path: string;
    maxSlotLevel?: number;
}
