import { describe, expect, it } from 'vitest';

import { schoolMasteryFromLearned } from '@/systems/skilltrees/rules/spells/school-mastery';
import type { LearnedNode } from '@/systems/skilltrees/rules/tree';
import type { MasteryTier } from '@/types/battle';

const node = (
    kind: LearnedNode['kind'],
    branchId: string,
    level: MasteryTier
): LearnedNode => ({
    kind,
    nodeId: `${branchId}-${level}`,
    branchId,
    level,
    skillId: null,
    circle: null,
});

const groups = { 'b-chaos': 'chaos', 'b-light': 'light', 'b-attack': null };

describe('schoolMasteryFromLearned', () => {
    it('takes the highest learned level of the branch of each school', () => {
        const masteryOf = schoolMasteryFromLearned(
            [
                node('branchLevel', 'b-chaos', 'basic'),
                node('branchLevel', 'b-chaos', 'expert'),
                node('branchLevel', 'b-light', 'advanced'),
                node('branchLevel', 'b-attack', 'expert'),
            ],
            groups
        );

        expect(masteryOf('chaos')).toBe('expert');
        expect(masteryOf('light')).toBe('advanced');
        expect(masteryOf('dark')).toBeNull();
        expect(masteryOf(null)).toBeNull();
    });

    it('racial and ultimate nodes do not count', () => {
        const masteryOf = schoolMasteryFromLearned(
            [
                node('racial', 'b-chaos', 'expert'),
                node('ultimate', 'b-chaos', 'expert'),
            ],
            groups
        );

        expect(masteryOf('chaos')).toBeNull();
    });
});
