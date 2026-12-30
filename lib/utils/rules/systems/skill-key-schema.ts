import { z } from 'zod';

import { OPEN_KEY, SKILL_KEYS, type SkillKey } from './skill-keys';

/** A skill of stored data and requests: every listed one of any system, and the open keys */
export const skillKeySchema: z.ZodType<SkillKey, SkillKey> = OPEN_KEY
    ? (z.union([z.enum(SKILL_KEYS), z.string().regex(OPEN_KEY)]) as z.ZodType<
          SkillKey,
          SkillKey
      >)
    : z.enum(SKILL_KEYS);
