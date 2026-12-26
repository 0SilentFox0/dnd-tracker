import { describe, expect, it } from 'vitest';

import { isRulesGroup, RULE_GROUP_IDS, RULE_GROUPS } from '../groups';

import {
    ALL_SECTIONS,
    sectionsOfComposition,
} from '@/lib/utils/rules/section-registry';
import { rulePaths } from '@/lib/utils/rules/sections';

describe('rule groups', () => {
    it('declares seven groups with unique accents', () => {
        expect(RULE_GROUP_IDS).toHaveLength(7);
        expect(new Set(RULE_GROUPS.map((g) => g.accent)).size).toBe(7);
        expect(isRulesGroup('combat')).toBe(true);
        expect(isRulesGroup('system')).toBe(false);
    });

    it('puts every registered section into a group', () => {
        const ungrouped = Object.entries(ALL_SECTIONS)
            .filter(([, s]) => !s.group)
            .map(([key]) => key);

        expect(ungrouped).toEqual([]);
    });

    it('uses only declared groups', () => {
        for (const section of Object.values(ALL_SECTIONS))
            expect(isRulesGroup(section.group)).toBe(true);
    });

    it('points dependsOn at existing rules', () => {
        const sections = sectionsOfComposition({
            base: 'd20',
            modules: ['morale', 'deathsaves', 'heroscaling'],
        } as never);

        const paths = new Set(rulePaths(sections));

        const missing = Object.values(sections)
            .flatMap((s) => Object.values(s.items))
            .flatMap((item) => item.dependsOn ?? [])
            .filter((dep) => !paths.has(dep.path));

        expect(missing).toEqual([]);
    });
});
