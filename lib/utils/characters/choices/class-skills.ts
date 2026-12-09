import { type DndSkill, isDndSkill } from '@/lib/constants/skills';
import { readSkillLevels } from '@/lib/constants/skill-levels';
import { choiceIssue } from '@/lib/utils/characters/choices/validate';
import type { ChoiceIssue, Picks } from '@/types/choices';
import type { GameClassData } from '@/types/classes';

/** Skill ids anywhere in picks (nested feat picks included). */
export function skillIdsInPicks(picks: Picks | undefined): DndSkill[] {
    return Object.values(picks ?? {}).flatMap((list) =>
        list.flatMap((p) => [
            ...(isDndSkill(p.id) ? [p.id] : []),
            ...skillIdsInPicks(p.picks),
        ])
    );
}

/** Only proficiency flags on the class skill list count against `skillChoices.count`; other manual levels are free. */
export function classSkillIssues(input: {
    skills: unknown;
    cls: Pick<GameClassData, 'skillChoices'>;
    otherSources: readonly DndSkill[];
}): ChoiceIssue[] {
    const { count, from } = input.cls.skillChoices;

    if (count <= 0 || from.length === 0) return [];

    const other = new Set<string>(input.otherSources);

    const own = Object.entries(readSkillLevels(input.skills)).filter(
        ([skill, level]) =>
            level === 1 && !other.has(skill) && from.includes(skill as DndSkill)
    );

    return own.length > count
        ? [choiceIssue('skills', 'CHOICE_COUNT', `${own.length}/${count}`)]
        : [];
}
