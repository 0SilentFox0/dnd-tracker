import type { Prisma } from '@prisma/client';

import type { CharacterFromPrisma } from '@/lib/utils/battle/kit';
import { normalizeTree, resolveLearned } from '@/systems/skilltrees/rules/tree';

export function referencedSkillIds(
    characters: Array<
        Pick<CharacterFromPrisma, 'id' | 'race' | 'personalSkillId'>
    >,
    trees: Array<Prisma.SkillTreeGetPayload<object>>,
    progressById?: Record<string, unknown>
): string[] {
    const treeByRace = new Map(trees.map((t) => [t.race, t]));

    const ids = new Set<string>();

    for (const c of characters) {
        const tree = treeByRace.get(c.race);

        if (tree) {
            for (const n of resolveLearned(
                normalizeTree(tree),
                progressById?.[c.id]
            ))
                if (n.skillId) ids.add(n.skillId);
        }

        const personal = c.personalSkillId?.trim();

        if (personal) ids.add(personal);
    }

    return [...ids];
}
