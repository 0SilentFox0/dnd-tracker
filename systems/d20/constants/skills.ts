import type { SystemSkill } from '@/lib/utils/rules/systems/skill-keys';
import { D20_META } from '@/systems/d20/meta';

export const D20_SKILLS: readonly SystemSkill[] = D20_META.vocab.skills;

/** The list d20 offers; stored data of a campaign may name the skills of any system */
export const D20_SKILL_KEYS = D20_SKILLS.map((s) => s.id);
