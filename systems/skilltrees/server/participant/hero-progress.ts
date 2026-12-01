import { skillTreeContext } from './context';

import type { HeroProgressReader } from '@/lib/server/systems/types';
import { magicMainSkillIds } from '@/lib/utils/battle/balance';
import {
    branchLevels,
    normalizeTree,
    resolveLearned,
} from '@/lib/utils/skills/progression';

export const skillTreeHeroProgress: HeroProgressReader = ({
    character,
    campaignContext,
}) => {
    const ctx = skillTreeContext.read(campaignContext);

    const { id } = character.row as { id?: string };

    const treeRow = ctx?.treeByRace[character.race];

    const progress = id ? ctx?.progress?.[id] : undefined;

    return {
        levels: treeRow
            ? branchLevels(resolveLearned(normalizeTree(treeRow), progress))
            : {},
        magicMainSkillIds: magicMainSkillIds(ctx?.mainSkills ?? []),
    };
};
