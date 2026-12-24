import type { Skill } from '@/systems/skilltrees/types';

export interface SkillCatalogStats {
    skills: number;
    categories: number;
    effects: number;
}

export function skillCatalogStats(skills: Skill[]): SkillCatalogStats {
    const categories = new Set<string>();

    let effects = 0;

    for (const skill of skills) {
        if (skill.mainSkillId) categories.add(skill.mainSkillId);

        effects += skill.abilitySummary?.length ?? 0;
    }

    return { skills: skills.length, categories: categories.size, effects };
}
