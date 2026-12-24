import type { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/server/systems/kit';
import { formatSkillResponse } from '@/systems/skilltrees/server/content/format-skill-response';
import { formatSkillsListResponse } from '@/systems/skilltrees/server/content/format-skills-response';

const ID_NAME = { select: { id: true, name: true } } as const;

const SKILL_LIST_SELECT = {
    id: true,
    campaignId: true,
    name: true,
    description: true,
    icon: true,
    image: true,
    appearanceDescription: true,
    spellId: true,
    spellGroupId: true,
    grantedSpellId: true,
    mainSkillId: true,
    abilities: true,
    createdAt: true,
    spell: ID_NAME,
    spellGroup: ID_NAME,
    grantedSpell: ID_NAME,
} satisfies Prisma.SkillSelect;

export async function readSkill(campaignId: string, skillId: string) {
    const skill = await prisma.skill.findFirst({
        where: { id: skillId, campaignId },
        include: { spell: ID_NAME, spellGroup: ID_NAME, grantedSpell: ID_NAME },
    });

    return skill ? formatSkillResponse(skill) : null;
}

export async function readSkillsList(campaignId: string) {
    const skills = await prisma.skill.findMany({
        where: { campaignId },
        select: SKILL_LIST_SELECT,
        orderBy: { createdAt: 'desc' },
    });

    return formatSkillsListResponse(skills);
}
