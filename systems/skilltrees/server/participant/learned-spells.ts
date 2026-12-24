import { skillTreeContext } from './context';
import { loadCharacterProgress } from './progress';

import { prisma } from '@/lib/server/systems/kit';
import type { LearnedSpellsLoader } from '@/lib/server/systems/types';
import {
    type CampaignSpellContext,
    type CharacterFromPrisma,
} from '@/lib/utils/battle/kit';
import { logger } from '@/lib/utils/common/logger';
import { normalizeTree, resolveLearned } from '@/systems/skilltrees/rules/tree';
import { schoolMasteryFromLearned } from '@/systems/skilltrees/rules/spells/school-mastery';
import { learnedSpellIdsFromNodes } from '@/systems/skilltrees/rules/spells/spell-learning-from-tree';
import { toSpellSkillInfo } from '@/systems/skilltrees/rules/spells/spell-learning-internals';
import type { MasteryTier } from '@/types/battle';

// a personal skill is not in the tree, so its spells are added separately
async function personalSpellIds(
    character: CharacterFromPrisma,
    context?: CampaignSpellContext
): Promise<string[]> {
    const id = character.personalSkillId?.trim();

    if (!id) return [];

    const skill = context
        ? context.allSkills.find((s) => s.id === id)
        : await prisma.skill.findFirst({
              where: { id, campaignId: character.campaignId },
          });

    const spellId = skill ? toSpellSkillInfo(skill).grantedSpellId : null;

    return spellId ? [spellId] : [];
}

export const resolveLearnedSpellsAndMastery: LearnedSpellsLoader = async ({
    character,
    knownSpells,
    context,
}) => {
    let baseKnownSpells = knownSpells;

    const none = () => ({ knownSpells: baseKnownSpells, schoolMastery: {} });

    try {
        baseKnownSpells = [
            ...new Set([
                ...knownSpells,
                ...(await personalSpellIds(character, context)),
            ]),
        ];

        const treeRow = context
            ? (skillTreeContext.read(context)?.treeByRace[character.race] ??
              null)
            : await prisma.skillTree.findFirst({
                  where: {
                      campaignId: character.campaignId,
                      race: character.race,
                  },
              });

        if (!treeRow) return none();

        const tree = normalizeTree(treeRow);

        const learned = resolveLearned(
            tree,
            await loadCharacterProgress(character, context)
        );

        if (learned.length === 0) return none();

        const skillIds = learned
            .map((n) => n.skillId)
            .filter((id): id is string => !!id);

        const branchIds = tree.branches.map((b) => b.id);

        const [skills, spells, mainSkills] = context
            ? [
                  context.allSkills.filter((s) => skillIds.includes(s.id)),
                  context.spells,
                  skillTreeContext.read(context)?.mainSkills ?? [],
              ]
            : await Promise.all([
                  prisma.skill.findMany({
                      where: {
                          campaignId: character.campaignId,
                          id: { in: skillIds },
                      },
                  }),
                  prisma.spell.findMany({
                      where: { campaignId: character.campaignId },
                      select: {
                          id: true,
                          level: true,
                          spellGroup: { select: { id: true } },
                      },
                  }),
                  prisma.mainSkill.findMany({
                      where: {
                          campaignId: character.campaignId,
                          id: { in: branchIds },
                      },
                      select: { id: true, spellGroupId: true },
                  }),
              ]);

        const branchSpellGroup = Object.fromEntries(
            tree.branches.map((b) => [
                b.id,
                mainSkills.find((m) => m.id === b.id)?.spellGroupId ??
                    b.spellGroupId,
            ])
        );

        const fromTree = learnedSpellIdsFromNodes(learned, {
            branchSpellGroup,
            skills: Object.fromEntries(
                skills.map((s) => [s.id, toSpellSkillInfo(s)])
            ),
            spells,
        });

        const masteryOf = schoolMasteryFromLearned(learned, branchSpellGroup);

        const schoolMastery: Record<string, MasteryTier> = {};

        for (const group of new Set(Object.values(branchSpellGroup))) {
            const level = group ? masteryOf(group) : null;

            if (group && level) schoolMastery[group] = level;
        }

        return {
            knownSpells: [...new Set([...baseKnownSpells, ...fromTree])],
            schoolMastery,
        };
    } catch (e) {
        logger.error(
            '[battle/learned-spells] load from tree failed',
            { characterId: character.id, race: character.race },
            e
        );

        return none();
    }
};
