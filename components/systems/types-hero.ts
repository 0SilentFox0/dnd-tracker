import type { ComponentType, Dispatch, SetStateAction } from 'react';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import type { Character, CharacterFormData } from '@/types/characters';
import type { HeroClassMode,StoredClassEntry } from '@/types/characters/hero-classes';
import type { FeatEntryForm, FeatEntryPrerequisite } from '@/types/content/feats';
import type { Race, RaceFormData } from '@/types/content/races';

export interface LevelUpCharacter {
    campaignId: string;
    id: string;
    entries: StoredClassEntry[];
    hero?: {
        race: string;
        level: number;
        scores: Record<AbilityKey, number>;
        skills: unknown;
    };
}

/** A hero whose level goes up by a pick; without it the level is a plain number */
export interface HeroLevelUpTarget {
    character: LevelUpCharacter;
    onLeveled(updated: Character): void;
}

export interface HeroPathTabProps {
    levelUp?: HeroLevelUpTarget;
}

export interface HeroLevelUpProps {
    level: number;
    maxLevel: number;
    onLevelUp(): void;
    target?: HeroLevelUpTarget;
}

export interface HeroChoicesSectionProps {
    formData: CharacterFormData;
    onSaved(updated: Character): void;
}

export interface HeroClassFieldProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    classMode: HeroClassMode;
}

/** A free text of the class line: the path a hero took inside the class */
export interface ClassPathFieldProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    containerClassName: string;
}

export interface LineageVariantFieldProps {
    basicInfo: CharacterFormBindings['basicInfo'];
    /** The picked origin; the base reads the variants it offers */
    race: Race | undefined;
}

export interface HeroSkillsSectionProps {
    campaignId: string;
    form: Pick<CharacterFormBindings, 'abilityScores' | 'skills'> & {
        formData: CharacterFormData;
    };
    /** The hero has class rows, so its levels come from them */
    classMode: boolean;
}

export interface HeroPicksNudgeProps {
    /** Replaces the dialog the nudge opens itself */
    onPick?(): void;
}

export interface RaceFormPartProps {
    campaignId: string;
    form: {
        data: RaceFormData;
        set: Dispatch<SetStateAction<RaceFormData>>;
    };
}

export interface RaceFormChoicesProps extends RaceFormPartProps {
    onValidityChange(ok: boolean, errorCount: number): void;
}

/** The keys of a talent's prerequisite that only its base knows */
export interface FeatPrerequisiteFieldsProps {
    value: FeatEntryPrerequisite;
    onChange(next: FeatEntryPrerequisite): void;
}

export interface FeatFormChoicesProps {
    campaignId: string;
    form: {
        data: FeatEntryForm;
        set: Dispatch<SetStateAction<FeatEntryForm>>;
    };
    onValidityChange(ok: boolean, errorCount: number): void;
}

/** UI half of `heroBuild`; the profile parts read the sheet from `useProfile()` */
export interface SystemHeroUi {
    /** Classes, background and their picks, above the panels of the «Path» tab */
    PathTab?: ComponentType<HeroPathTabProps>;
    LevelUp?: ComponentType<HeroLevelUpProps>;
    /** The «Choices» tab of the editor */
    ChoicesSection?: ComponentType<HeroChoicesSectionProps>;
    /** Badge of the sheet header: open picks */
    PendingPicks?: ComponentType;
    /** Reminder of open spell picks on the «Path» and «Magic» tabs */
    SpellPicksNudge?: ComponentType<HeroPicksNudgeProps>;
    /** Whether heroes here level by class; a host without the slot calls `useNoClassMode` */
    useClassMode?(campaignId: string): HeroClassMode;
    /** Under the origin in the editor and in the DM quiz; absent = no field */
    LineageVariantField?: ComponentType<LineageVariantFieldProps>;
    /** Beside the free class name; absent = no field */
    ClassPathField?: ComponentType<ClassPathFieldProps>;
    /** Class rows of the character form */
    ClassField?: ComponentType<HeroClassFieldProps>;
    /** Saves and skills of the editor with what the picks give; absent = plain checkboxes */
    SkillsSection?: ComponentType<HeroSkillsSectionProps>;
    RaceFormTabs?: {
        /** Extra section of the stats tab */
        Stats?: ComponentType<RaceFormPartProps>;
        /** Content of the choices tab; absent = no tab */
        Choices?: ComponentType<RaceFormChoicesProps>;
    };
    FeatFormTabs?: {
        /** Fields of the base in the prerequisite section; absent = only the text */
        Prerequisite?: ComponentType<FeatPrerequisiteFieldsProps>;
        /** Content of the choices tab; absent = no tab */
        Choices?: ComponentType<FeatFormChoicesProps>;
    };
}
