import { useMainSkills } from './useMainSkills';
import { useSkills } from './useSkills';
import { useSkillTrees } from './useSkillTrees';

import { useRaces, useSpellGroups } from '@/lib/hooks/systems-kit';

export function useSkillTreeTransferData(campaignId: string) {
    const trees = useSkillTrees(campaignId);

    const mainSkills = useMainSkills(campaignId);

    const skills = useSkills(campaignId);

    const races = useRaces(campaignId);

    const spellGroups = useSpellGroups(campaignId);

    return trees.data &&
        mainSkills.data &&
        skills.data &&
        races.data &&
        spellGroups.data
        ? {
              trees: trees.data,
              mainSkills: mainSkills.data,
              skills: skills.data,
              races: races.data,
              spellGroups: spellGroups.data,
          }
        : null;
}
