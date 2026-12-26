import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { Choice } from '@/systems/d20/types/choices';

export interface BackgroundData {
    id: string;
    name: string;
    icon: string | null;
    description: string | null;
    choices: Choice[];
    skillProficiencies: SkillKey[];
    toolProficiencies: string[];
    originFeatId: string | null;
    equipmentText: string | null;
}

export type BackgroundFormData = Omit<BackgroundData, 'id'>;
