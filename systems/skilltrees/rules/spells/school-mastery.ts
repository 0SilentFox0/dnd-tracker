import type { MasteryOf } from '@/lib/utils/systems-kit/spells';
import type { LearnedNode } from '@/systems/skilltrees/rules/tree';
import type { MasteryTier } from '@/types/battle';

const MASTERY_ORDER: Record<MasteryTier, number> = {
    basic: 1,
    advanced: 2,
    expert: 3,
};

export function schoolMasteryFromLearned(
    learned: LearnedNode[],
    branchSpellGroup: Record<string, string | null>
): MasteryOf {
    const byGroup = new Map<string, MasteryTier>();

    for (const node of learned) {
        if (node.kind !== 'branchLevel' || !node.branchId || !node.level)
            continue;

        const group = branchSpellGroup[node.branchId];

        if (!group) continue;

        const current = byGroup.get(group);

        if (!current || MASTERY_ORDER[node.level] > MASTERY_ORDER[current])
            byGroup.set(group, node.level);
    }

    return (groupId) => (groupId ? (byGroup.get(groupId) ?? null) : null);
}
