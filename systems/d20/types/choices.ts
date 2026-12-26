import type { CharacterFeat, Picks } from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

export interface ChoicesState {
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    raceChoices: Picks;
    feats: CharacterFeat[];
    classes: CharacterClassEntry[];
}

export interface ChoicesBody {
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    raceChoices?: Picks;
    feats?: CharacterFeat[];
    classChoices?: Record<string, Picks>;
    classSubclasses?: Record<string, string>;
    /** see `EditPatch` */
    _base?: Record<string, string>;
}

export type ChoiceErrorCode =
    | 'CHOICE_UNKNOWN'
    | 'CHOICE_COUNT'
    | 'CHOICE_DUPLICATE'
    | 'CHOICE_LOCKED'
    | 'CHOICE_INCOMPLETE'
    | 'CHOICE_MIN_LEVEL'
    | 'CHOICE_REQUIRES'
    | 'FEAT_TYPE'
    | 'FEAT_PREREQUISITE'
    | 'FEAT_NOT_REPEATABLE'
    | 'SKILL_NOT_ALLOWED'
    | 'EXPERTISE_NEEDS_PROFICIENCY'
    | 'SPELL_NOT_IN_LIST'
    | 'ABILITY_SCORE_CAP'
    | 'CHOICES_NEED_CLASSES'
    | 'ORIGIN_FEAT_ONLY_ONE'
    | 'DM_FEAT_ONLY_DM';

export interface ChoiceIssue {
    /** "raceChoices.elven-lineage", "classes.<classId>.metamagic", "feats.0.<choiceId>" */
    path: string;
    code: ChoiceErrorCode;
    message: string;
    params?: { detail: string };
}
