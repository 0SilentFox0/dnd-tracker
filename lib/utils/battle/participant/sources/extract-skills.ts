import type { Prisma } from '@prisma/client';

import type { SkillEntry } from '@/lib/utils/abilities/build/collect';

export type SkillRowEntry = SkillEntry & {
    row: Prisma.SkillGetPayload<object>;
};
