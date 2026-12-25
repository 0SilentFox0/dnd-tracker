import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { PROFICIENCY_KINDS } from '@/lib/constants/artifacts';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { flagBase } from '@/lib/utils/abilities/schema/flag-base';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';

const abilityKeys = z.array(z.enum(ABILITY_KEYS)).max(LIST_LIMITS.parts).min(1);

const skills = z.array(z.enum(SKILL_KEYS)).max(LIST_LIMITS.parts).min(1);

export const D20_FLAG_SCHEMAS = [
    z.object({
        ...flagBase,
        flag: z.literal('saveProficiency'),
        abilities: abilityKeys,
    }),
    z.object({ ...flagBase, flag: z.literal('skillProficiency'), skills }),
    z.object({ ...flagBase, flag: z.literal('skillExpertise'), skills }),
    z.object({
        ...flagBase,
        flag: z.literal('proficiency'),
        kinds: z.array(z.enum(PROFICIENCY_KINDS)).max(LIST_LIMITS.parts).min(1),
    }),
    z.object({ ...flagBase, flag: z.literal('initiativeSwap') }),
    z.object({ ...flagBase, flag: z.literal('dragFree') }),
] as const;
