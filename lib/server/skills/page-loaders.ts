import { prisma } from '@/lib/db';

export const listSpellOptions = (campaignId: string) =>
    prisma.spell.findMany({
        where: { campaignId },
        select: { id: true, name: true },
        orderBy: { createdAt: 'desc' },
    });

export const listMainSkillRows = (campaignId: string) =>
    prisma.mainSkill.findMany({
        where: { campaignId },
        orderBy: { createdAt: 'asc' },
    });

export const findMainSkillRow = (campaignId: string, mainSkillId: string) =>
    prisma.mainSkill.findFirst({ where: { id: mainSkillId, campaignId } });
