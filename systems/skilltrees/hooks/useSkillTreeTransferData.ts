import { useSkillTrees } from './useSkillTrees';

import { useRaces } from '@/lib/hooks/races';
import { useSpellGroups } from '@/lib/hooks/spells';
import { useMainSkills } from './useMainSkills';
import { useSkills } from './useSkills';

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
