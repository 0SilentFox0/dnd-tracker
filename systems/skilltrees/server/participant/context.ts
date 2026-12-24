import type { Prisma } from '@prisma/client';

import { defineContextExt } from '@/lib/utils/battle/kit';

export interface SkillTreeContextBranch {
    id: string;
    spellGroupId: string | null;
    name: string;
    role: string | null;
}

export interface SkillTreeContext {
    treeByRace: Record<string, Prisma.SkillTreeGetPayload<object> | null>;
    mainSkills: SkillTreeContextBranch[];
    progress?: Record<string, unknown>;
}

export const skillTreeContext =
    defineContextExt<SkillTreeContext>('skilltrees');
