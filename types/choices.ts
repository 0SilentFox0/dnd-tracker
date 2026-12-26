import type { AbilityKey } from '@/lib/constants/abilities';
import type { CHOICE_KINDS, FEAT_TYPES } from '@/lib/constants/choices';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { Ability, AbilitySource, DerivedAbility } from '@/types/abilities';
import type { CharacterClassEntry } from '@/types/classes';
import type { LogLine, TextRef } from '@/types/text';

export type { TextRef };

export type TextParams = Record<string, string | number>;

export type ChoiceKind = (typeof CHOICE_KINDS)[number];

export type FeatType = (typeof FEAT_TYPES)[number];

export type ChoiceOwner = 'race' | 'class' | 'feat' | 'background';

export interface SpellGrantPolicy {
    sharedPool?: string;
    uses: number | 'proficiency';
    rest: 'short' | 'long';
    castLevel?: number;
    via?: 'grant' | 'slotOrGrant';
    dcAbility?: AbilityKey;
}

export interface SelectedSpellGrant {
    spellId: string;
    label: LogLine;
    sourceKey: string;
    grantPolicy: SpellGrantPolicy;
}

export interface StartingKit {
    items: { artifact: string; quantity: number }[];
    gp: number;
}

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

export interface StartingKitResult {
    kitSkipped?: string[];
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

export interface FeatPrerequisite {
    manualText?: string[];
    level?: number;
    scores?: { abilities: AbilityKey[]; min: number };
    text?: string;
}

export interface FeatData {
    id: string;
    name: string;
    icon: string | null;
    type: FeatType;
    prerequisite: FeatPrerequisite;
    repeatable: boolean;
    xpCost?: number | null;
    maxRank?: number | null;
    description: string | null;
    abilities: Ability[];
    choices: Choice[];
}

export type FeatFormData = Omit<FeatData, 'id'>;

export interface SpellRef {
    id: string;
    name: string;
    level: number;
    lists: string[];
    icon?: string | null;
}

export interface ChoiceRace {
    id: string;
    name: string;
    choices: Choice[];
}

export interface SheetBackground {
    id: string;
    name: string;
    icon: string | null;
    equipmentText: string | null;
    picks: TextRef[];
    description: string | null;
    skills: SkillKey[];
    tools: string[];
    originFeat: { id: string; name: string } | null;
    open: number;
    /** key of the first open wizard step of the background, if any */
    openKey: string | null;
}

export interface SheetChoices {
    background?: SheetBackground;
    pending: number;
    canEdit?: boolean;
    lineage: string | null;
    feats: Array<{
        key: string;
        id: string;
        name: string;
        type: FeatType;
        from: TextRef;
        picks: TextRef[];
    }>;
    options: Array<{ owner: string; label: string; names: string[] }>;
    spellSources: Record<string, TextRef>;
    expertise: SkillKey[];
}

export interface ChoiceGroup {
    source: AbilitySource;
    abilities: DerivedAbility[];
}

export interface ChoiceSelections {
    tools?: string[];
    background?: Omit<SheetBackground, 'open' | 'openKey'>;
    groups: ChoiceGroup[];
    skills: SkillKey[];
    expertise: SkillKey[];
    spells: Array<{ spellId: string; label: LogLine; source: TextRef }>;
    spellGrants: SelectedSpellGrant[];
    slotSpells: string[];
    spellAbility: Record<string, AbilityKey>;
    feats: Array<{ key: string; feat: FeatData; picks: Picks; from: TextRef }>;
    options: Array<{ owner: string; label: string; names: string[] }>;
    lineage: string | null;
}
