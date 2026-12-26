import { useMemo } from 'react';

import { useSkills } from './useSkills';
import { useSkillTrees } from './useSkillTrees';

import { countRaceSkills } from '@/systems/skilltrees/rules/race-skill-count';
import type { Race } from '@/types/content/races';

export function useRaceSkillCount(campaignId: string, race: Race): number {
    const trees = useSkillTrees(campaignId);

    const { data: skills = [] } = useSkills(campaignId);

    const tree = trees.data?.find((t) => t.race.trim() === race.name.trim());

    return useMemo(
        () => countRaceSkills(race, skills, tree?.skills),
        [race, skills, tree]
    );
}
