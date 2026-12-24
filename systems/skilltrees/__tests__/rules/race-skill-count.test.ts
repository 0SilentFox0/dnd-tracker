import { describe, expect, it } from 'vitest';

import {
    countRaceSkills,
    countTreeSkills,
} from '@/systems/skilltrees/rules/race-skill-count';

describe('countRaceSkills', () => {
    const skills = [
        { mainSkillId: 'ms1' },
        { mainSkillId: 'ms2' },
        { mainSkillId: null },
    ];

    it('counts skills of the allowed branches plus skills without a branch', () => {
        expect(countRaceSkills({ availableSkills: ['ms1'] }, skills)).toBe(2);
    });

    it('without branch limits counts every skill', () => {
        expect(countRaceSkills({ availableSkills: [] }, skills)).toBe(3);
    });

    it('a race with a tree counts the skills of the tree', () => {
        const tree = {
            mainSkills: [{ id: 'racial', levelSkillIds: { basic: 's1' } }],
            ultimateSkill: { id: 'u1' },
        };

        expect(countRaceSkills({ availableSkills: ['ms1'] }, skills, tree)).toBe(
            2
        );
    });
});

describe('countTreeSkills', () => {
    it('counts distinct skills: branch levels, slots, racial levels, ultimate', () => {
        const branch = (id: string, n: number) => ({
            id,
            levelSkillIds: {
                basic: `${id}-1`,
                advanced: `${id}-2`,
                expert: `${id}-3`,
            },
            levels: {
                basic: {
                    circle3: [1, 2, 3].map((i) => ({ id: `${id}-o${i}` })),
                    circle2: [1, 2].map((i) => ({ id: `${id}-m${i}` })),
                    circle1: [{ id: `${id}-i1` }],
                },
            },
            n,
        });

        const tree = {
            mainSkills: [
                branch('a', 0),
                branch('b', 0),
                {
                    id: 'racial',
                    levelSkillIds: {
                        basic: 'r1',
                        advanced: 'r2',
                        expert: 'r3',
                    },
                },
            ],
            ultimateSkill: { id: 'u' },
        };

        expect(countTreeSkills(tree)).toBe(2 * 9 + 4);
        expect(countTreeSkills({ mainSkills: [], ultimateSkill: null })).toBe(
            0
        );
    });
});
