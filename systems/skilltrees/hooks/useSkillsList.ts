'use client';

import { useCallback, useMemo, useState } from 'react';

import { useSearch } from '@/lib/hooks/common';
import { useMainSkills } from '@/lib/hooks/skills';
import {
    useDeleteAllSkills,
    useDeleteSkill,
    useDuplicateSkill,
    useSkills,
} from '@/lib/hooks/skills';
import { skillCatalogStats } from '@/systems/skilltrees/rules/catalog-stats';
import {
    convertGroupedSkillsToArray,
    groupSkillsByMainSkill,
} from '@/systems/skilltrees/rules/skill-groups';
import type { Skill } from '@/types/skills';

export interface SkillListGroup {
    name: string;
    skills: Skill[];
    color?: string;
}

export function useSkillsList(campaignId: string) {
    const { data: skills = [], isLoading } = useSkills(campaignId);

    const { data: mainSkills = [] } = useMainSkills(campaignId);

    const deleteAll = useDeleteAllSkills(campaignId);

    const deleteOne = useDeleteSkill(campaignId);

    const duplicate = useDuplicateSkill(campaignId);

    const fieldsOf = useCallback(
        (skill: Skill) => [
            skill.name,
            mainSkills.find((ms) => ms.id === skill.mainSkillId)?.name,
        ],
        [mainSkills]
    );

    const search = useSearch(skills, fieldsOf);

    const groups = useMemo<SkillListGroup[]>(
        () =>
            convertGroupedSkillsToArray(
                groupSkillsByMainSkill(search.items, mainSkills)
            ).map(([name, groupSkills]) => ({
                name,
                skills: groupSkills,
                color: mainSkills.find((ms) => ms.name === name)?.color,
            })),
        [search.items, mainSkills]
    );

    const [picked, setPicked] = useState<string | null>(null);

    const selected = groups.some((g) => g.name === picked) ? picked : null;

    const visibleGroups = selected
        ? groups.filter((g) => g.name === selected)
        : groups;

    const stats = useMemo(() => skillCatalogStats(skills), [skills]);

    return {
        skills,
        stats,
        rail: { selected, select: setPicked },
        visibleGroups,
        isLoading,
        search,
        groups,
        actions: {
            deleteSkill: (skillId: string) => deleteOne.mutateAsync(skillId),
            duplicateSkill: (skillId: string) =>
                void duplicate.mutateOk(skillId),
            removeAll: () => deleteAll.mutateAsync(),
        },
    };
}
