import { normalizeTree } from '@/systems/skilltrees/rules/tree';
import type { Skill } from '@/systems/skilltrees/types';
import type { Race } from '@/types/content/races';

export function countTreeSkills(rawTree: unknown): number {
    const { nodes } = normalizeTree({ id: '', skills: rawTree });

    return new Set(
        [...nodes.values()].flatMap((n) => (n.skillId ? [n.skillId] : []))
    ).size;
}

/** Skills of the race's tree; without a tree, the skills of the branches the race may take */
export function countRaceSkills(
    race: Pick<Race, 'availableSkills'>,
    skills: Pick<Skill, 'mainSkillId'>[],
    rawTree?: unknown
): number {
    if (rawTree) return countTreeSkills(rawTree);

    const allowed = Array.isArray(race.availableSkills)
        ? race.availableSkills
        : [];

    if (allowed.length === 0) return skills.length;

    return skills.filter(
        (skill) => !skill.mainSkillId || allowed.includes(skill.mainSkillId)
    ).length;
}
