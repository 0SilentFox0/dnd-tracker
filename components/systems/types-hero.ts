import type { ComponentType, Dispatch, SetStateAction } from 'react';

import type { LevelUpCharacter } from '@/systems/d20/hooks/hero';
import type { Character, CharacterFormData } from '@/types/characters';
import type { FeatFormData } from '@/types/choices';
import type { CharacterClassEntry, GameClassData } from '@/types/classes';
import type { RaceFormData } from '@/types/races';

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
    value: CharacterClassEntry[];
    classes: GameClassData[];
    onChange(entries: CharacterClassEntry[]): void;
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

export interface FeatFormChoicesProps {
    campaignId: string;
    form: {
        data: FeatFormData;
        set: Dispatch<SetStateAction<FeatFormData>>;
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
    /** Class rows of the character form and the quiz */
    ClassField?: ComponentType<HeroClassFieldProps>;
    RaceFormTabs?: {
        /** Extra section of the stats tab */
        Stats?: ComponentType<RaceFormPartProps>;
        /** Content of the choices tab; absent = no tab */
        Choices?: ComponentType<RaceFormChoicesProps>;
    };
    FeatFormTabs?: {
        /** Content of the choices tab; absent = no tab */
        Choices?: ComponentType<FeatFormChoicesProps>;
    };
}
