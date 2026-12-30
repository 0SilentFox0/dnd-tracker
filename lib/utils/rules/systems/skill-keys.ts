import { z } from 'zod';

import type { SystemSelection } from './catalog';
import { compositionVocab } from './composition-vocab';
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

const PATTERNS = moduleVocab('skillPatterns').map((p) => p.id);

const OPEN_KEY = PATTERNS.length
    ? new RegExp(`^(?:${PATTERNS.join('|')})$`)
    : null;

export const isSkillKey = (id: string): id is SkillKey =>
    ABILITY_OF.has(id) || !!OPEN_KEY?.test(id);

/** A skill of stored data and requests: every listed one of any system, and the open keys */
export const skillKeySchema: z.ZodType<SkillKey, SkillKey> = OPEN_KEY
    ? (z.union([z.enum(SKILL_KEYS), z.string().regex(OPEN_KEY)]) as z.ZodType<
          SkillKey,
          SkillKey
      >)
    : z.enum(SKILL_KEYS);

/** Of the skill in the campaign's system: the same id may roll another ability elsewhere */
export const skillAbilityOf = (
    system: SystemSelection,
    id: string
): AbilityKey | undefined =>
    compositionVocab(system, 'skills').find((s) => s.id === id)?.ability;

export const skillAbility = (skill: SkillKey): AbilityKey =>
    ABILITY_OF.get(skill)!;
