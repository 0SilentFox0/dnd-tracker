import type { Prisma } from '@prisma/client';

import { readProgressTable } from '../progress-store';
import { skillTreeContext } from './context';

import { prisma } from '@/lib/server/systems/kit';
import type { CharacterContextLoader } from '@/lib/server/systems/types';
import { type CharacterFromPrisma } from '@/lib/utils/battle/kit';
import { referencedSkillIds } from '@/systems/skilltrees/rules/referenced-skills';
import {
    normalizeTree,
    readUnlocked,
    resolveLearned,
    skillPoints,
} from '@/systems/skilltrees/rules/tree';

type Tree = Prisma.SkillTreeGetPayload<object>;

function learnedNeeds(
    character: CharacterFromPrisma,
    tree: Tree | null,
    progress: unknown
) {
    const normalized = tree ? normalizeTree(tree) : null;

    const learned = normalized ? resolveLearned(normalized, progress) : [];

    return {
        freePoints: normalized
            ? skillPoints(
                  normalized,
                  readUnlocked(normalized, progress),
                  character.level
              ).free
            : 0,
        learned: learned.length > 0,
        skillIds: referencedSkillIds([character], tree ? [tree] : [], {
            [character.id]: progress,
        }),
        branchIds: normalized?.branches.map((b) => b.id) ?? [],
        branchGroupIds: (normalized?.branches ?? []).flatMap((b) =>
            b.spellGroupId ? [b.spellGroupId] : []
        ),
    };
}

type LearnedNeeds = ReturnType<typeof learnedNeeds>;

async function loadLibrary(campaignId: string, needs: LearnedNeeds) {
    const [skills, mainSkills] = await Promise.all([
        needs.skillIds.length > 0
            ? prisma.skill.findMany({
                  where: { campaignId, id: { in: needs.skillIds } },
              })
            : [],
        needs.learned
            ? prisma.mainSkill.findMany({
                  where: { campaignId, id: { in: needs.branchIds } },
                  select: {
                      id: true,
                      spellGroupId: true,
                      name: true,
                      role: true,
                  },
              })
            : [],
    ]);

    const groupIds = [
        ...new Set([
            ...needs.branchGroupIds,
            ...[...mainSkills, ...skills].flatMap((s) => s.spellGroupId ?? []),
        ]),
    ];

    const spells =
        needs.learned && groupIds.length > 0
            ? await prisma.spell.findMany({
                  where: { campaignId, groupId: { in: groupIds } },
                  select: { id: true, level: true, groupId: true },
              })
            : [];

    return { skills, mainSkills, spells };
}

export const skillTreeCharacterContext: CharacterContextLoader = {
    load: async ({ character, campaignId }) => {
        const [tree, progress]: [Tree | null, unknown] = await Promise.all([
            prisma.skillTree.findFirst({
                where: { campaignId, race: character.race },
            }),
            readProgressTable(character.id),
        ]);

        const needs = learnedNeeds(character, tree, progress);

        const library = await loadLibrary(campaignId, needs);

        const holder = { ext: {} };

        skillTreeContext.write(holder, {
            treeByRace: { [character.race]: tree },
            mainSkills: library.mainSkills,
            progress: { [character.id]: progress },
        });

        return {
            ext: holder.ext,
            freePoints: needs.freePoints,
            skills: library.skills,
            spells: library.spells.map((s) => ({
                id: s.id,
                level: s.level,
                spellGroup: s.groupId ? { id: s.groupId } : null,
            })),
        };
    },
};
