import { readSkillsList } from './read-skills-list';

import 'server-only';
import { prisma } from '@/lib/server/systems/kit';

export async function loadSkillsPrint(campaignId: string) {
    const [campaign, skills, mainSkills, skillTrees] = await Promise.all([
        prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { name: true },
        }),
        readSkillsList(campaignId),
        prisma.mainSkill.findMany({
            where: { campaignId },
            select: {
                id: true,
                name: true,
                color: true,
                spellGroup: { select: { name: true } },
            },
            orderBy: { name: 'asc' },
        }),
        prisma.skillTree.findMany({
            where: { campaignId },
            select: { id: true, skills: true },
        }),
    ]);

    return {
        campaignName: campaign.name,
        skills,
        mainSkills: mainSkills.map(({ spellGroup, ...row }) => ({
            ...row,
            spellGroupName: spellGroup?.name ?? null,
        })),
        skillTrees,
    };
}
