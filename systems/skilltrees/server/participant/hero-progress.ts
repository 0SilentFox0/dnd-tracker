import { skillTreeContext } from './context';

import type { HeroProgressReader } from '@/lib/server/systems/types';
import {
    getNonMagicBranchDpr,
    getSpellDprFromBranchLevels,
} from '@/systems/skilltrees/rules/balance/branch-dpr';
import { magicMainSkillIds } from '@/systems/skilltrees/rules/balance/magic-school';
import {
    branchLevels,
    normalizeTree,
    resolveLearned,
} from '@/systems/skilltrees/rules/tree';

export const skillTreeHeroProgress: HeroProgressReader = ({
    character,
    campaignContext,
}) => {
    const ctx = skillTreeContext.read(campaignContext);

    const { id } = character.row as { id?: string };

    const treeRow = ctx?.treeByRace[character.race];

    if (!treeRow) return undefined;

    const levels = branchLevels(
        resolveLearned(
            normalizeTree(treeRow),
            id ? ctx.progress?.[id] : undefined
        )
    );

    const magicIds = magicMainSkillIds(ctx.mainSkills);

    return {
        extraDpr: {
            weapon: getNonMagicBranchDpr(levels, magicIds),
            spell: getSpellDprFromBranchLevels(levels, magicIds),
        },
    };
};
