import { useMemo } from 'react';

import { useSkillTrees } from './useSkillTrees';

import { useSkills } from '@/lib/hooks/skills';
import {
    type RaceRacialSkills,
    raceRacialSkills,
} from '@/systems/skilltrees/rules/racial-skills';

export function useRacialSkills(
    campaignId: string,
    raceName: string
): RaceRacialSkills {
    const trees = useSkillTrees(campaignId);

    const { data: skills = [] } = useSkills(campaignId);

    const tree = trees.data?.find((t) => t.race.trim() === raceName.trim());

    return useMemo(
        () => raceRacialSkills(tree?.skills, skills),
        [tree, skills]
    );
}
