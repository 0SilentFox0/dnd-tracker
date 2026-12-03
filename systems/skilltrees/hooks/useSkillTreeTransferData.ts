import { useSkillTrees } from './useSkillTrees';

import { useRaces } from '@/lib/hooks/races';
import { useMainSkills, useSkills } from '@/lib/hooks/skills';
import { useSpellGroups } from '@/lib/hooks/spells';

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
