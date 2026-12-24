import type { Ability, ConversionIssue } from '@/lib/utils/abilities/schema';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import type { MainSkillRole } from '@/systems/skilltrees/constants/main-skills';
import type { IdName } from '@/types/common';

export interface Skill {
    abilities?: Ability[];
    abilitySummary?: AbilityFlowSummary[];
    abilityIssues?: ConversionIssue[];
    id: string;
    campaignId: string;
    name: string;
    description: string | null;
    icon: string | null;
    image?: string | null;
    appearanceDescription?: string | null;
    spellId: string | null;
    spellGroupId: string | null;
    mainSkillId?: string | null;
    grantedSpellId?: string | null;
    createdAt: Date;
    spell?: IdName | null;
    spellGroup?: IdName | null;
    grantedSpell?: IdName | null;
}

export type PersonalSkillOption = Pick<
    Skill,
    'id' | 'name' | 'icon' | 'description'
>;

/** Request body of POST/PATCH `/skills` (grouped by form section). */
export interface GroupedSkillPayload {
    basicInfo: {
        name: string;
        description?: string;
        icon?: string;
    };
    abilities: Ability[];
    spellData: {
        spellId: string | null;
        spellGroupId: string | null;
        grantedSpellId: string | null;
    };
    mainSkillData: {
        mainSkillId: string | null;
    };
}

export interface SkillUpdatePayload {
    basicInfo?: {
        name?: string;
        description?: string;
        icon?: string | null;
        races?: string[];
        isRacial?: boolean;
    };
    spellData?: {
        spellId?: string | null;
        spellGroupId?: string | null;
    };
    mainSkillData?: {
        mainSkillId?: string | null;
    };
}

export interface SkillTreeRow {
    id: string;
    campaignId: string;
    race: string;
    skills: unknown;
    createdAt: string;
}

export interface SkillFormValues {
    name: string;
    description: string;
    icon: string;
    abilities: Ability[];
    spellId: string | null;
    spellGroupId: string | null;
    grantedSpellId: string | null;
    mainSkillId: string | null;
}

export interface SkillFormBinding {
    data: SkillFormValues;
    set: <K extends keyof SkillFormValues>(
        key: K,
        value: SkillFormValues[K]
    ) => void;
}

export interface MainSkill {
    id: string;
    campaignId: string;
    name: string;
    color: string;
    icon?: string | null;
    isEnableInSkillTree?: boolean;
    spellGroupId?: string | null;
    role?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface MainSkillFormData {
    name: string;
    color: string;
    icon?: string;
    isEnableInSkillTree?: boolean;
    spellGroupId?: string | null;
    role?: MainSkillRole | null;
}
