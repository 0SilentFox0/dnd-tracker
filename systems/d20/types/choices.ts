import type { AbilityKey } from '@/lib/constants/abilities';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { CHOICE_KINDS, FEAT_TYPES } from '@/systems/d20/constants/choices';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';
import type { SpellGrantPolicy } from '@/systems/d20/types/selections';
import type { Ability } from '@/types/abilities';
import type { StartingKit } from '@/types/characters/picks';
import type { CharacterFeat, Picks } from '@/types/characters/picks';
import type { FeatEntry } from '@/types/content/feats';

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

export type ChoiceKind = (typeof CHOICE_KINDS)[number];

export type FeatType = (typeof FEAT_TYPES)[number];

export type ChoiceOwner = 'race' | 'class' | 'feat' | 'background';

export interface ChoiceOption {
    id: string;
    name: string;
    description?: string;
    minLevel?: number;
    requires?: string[];
    abilities: Ability[];
    spells?: { level: number; spellId: string; grant?: SpellGrantPolicy }[];
    kit?: StartingKit;
    /** what this option of a `feat` choice asks next, as a picked feat does; filled by the system, never stored */
    choices?: Choice[];
}

export interface Choice {
    id: string;
    label: string;
    description?: string;
    level: number;
    count: number | { scale: string };
    lineage?: true;
    atCreation?: true;
    kind: ChoiceKind;
    options?: ChoiceOption[];
    featTypes?: FeatType[];
    skills?: SkillKey[];
    abilities?: AbilityKey[];
    points?: number;
    max?: number;
    maxPerAbility?: number;
    spells?: { lists: string[]; minLevel: number; maxLevel: number | 'slots' };
    grant?: SpellGrantPolicy;
    bindsAbility?: true;
    castWithBound?: true;
}

export type FeatPrerequisite = {
    manualText?: string[];
    level?: number;
    scores?: { abilities: AbilityKey[]; min: number };
    text?: string;
};

/** A feat as the 5e base reads it */
export interface FeatData
    extends Omit<FeatEntry, 'type' | 'prerequisite' | 'choices'> {
    type: FeatType;
    prerequisite: FeatPrerequisite;
    choices: Choice[];
}

export type FeatFormData = Omit<FeatData, 'id'>;

export interface ChoiceRace {
    id: string;
    name: string;
    choices: Choice[];
}
