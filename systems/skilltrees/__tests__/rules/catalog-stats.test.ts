import { describe, expect, it } from 'vitest';

import { skillCatalogStats } from '@/systems/skilltrees/rules/catalog-stats';
import type { Skill } from '@/systems/skilltrees/types';

const skill = (over: Partial<Skill>) =>
    ({ id: 'x', name: 'n', ...over }) as Skill;

describe('skillCatalogStats', () => {
    it('is all zeros for an empty list', () => {
        expect(skillCatalogStats([])).toEqual({
            skills: 0,
            categories: 0,
            effects: 0,
        });
    });

    it('treats a missing abilitySummary as zero effects', () => {
        expect(skillCatalogStats([skill({}), skill({})]).effects).toBe(0);
    });

    it('counts distinct non-null main skills', () => {
        const stats = skillCatalogStats([
            skill({ mainSkillId: 'm1' }),
            skill({ mainSkillId: 'm1' }),
            skill({ mainSkillId: null }),
            skill({}),
        ]);

        expect(stats.categories).toBe(1);
        expect(stats.skills).toBe(4);
    });

    it('sums ability summary lines', () => {
        const line = { when: [] } as never;

        const stats = skillCatalogStats([
            skill({ abilitySummary: [line, line] }),
            skill({ abilitySummary: [line] }),
            skill({}),
        ]);

        expect(stats.effects).toBe(3);
    });
});
