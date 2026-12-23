import { moduleVocab, type ModuleVocabId } from './vocab';

import type { AbilityKey } from '@/lib/constants/abilities';

/** Skills of every installed system: what stored heroes, classes and choices may name. The list of one campaign is `sheet.skills` */
export type SkillKey = ModuleVocabId<'skills'>;

export interface SystemSkill {
    id: SkillKey;
    ability: AbilityKey;
}

export const VOCAB_SKILLS = moduleVocab('skills') as readonly SystemSkill[];

export const SKILL_KEYS: readonly SkillKey[] = VOCAB_SKILLS.map((s) => s.id);

const ABILITY_OF = new Map<string, AbilityKey>(
    VOCAB_SKILLS.map((s) => [s.id, s.ability])
);

export const isSkillKey = (id: string): id is SkillKey => ABILITY_OF.has(id);

export const skillAbility = (skill: SkillKey): AbilityKey =>
    ABILITY_OF.get(skill)!;
