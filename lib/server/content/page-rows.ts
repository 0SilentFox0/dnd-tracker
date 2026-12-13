import { prisma } from '@/lib/db';

export const findClassRow = (campaignId: string, classId: string) =>
    prisma.gameClass.findFirst({ where: { id: classId, campaignId } });

export const findFeatRow = (campaignId: string, featId: string) =>
    prisma.feat.findFirst({ where: { id: featId, campaignId } });

export const findRaceRow = (campaignId: string, raceId: string) =>
    prisma.race.findFirst({ where: { id: raceId, campaignId } });

export const findBackgroundRow = (campaignId: string, backgroundId: string) =>
    prisma.background.findFirst({ where: { id: backgroundId, campaignId } });

export const findSpellGroupRow = (campaignId: string, groupId: string) =>
    prisma.spellGroup.findFirst({
        where: { id: groupId, campaignId },
        select: { id: true, name: true, color: true, icon: true },
    });

export const listSpellGroupRows = (campaignId: string) =>
    prisma.spellGroup.findMany({
        where: { campaignId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, color: true, icon: true },
    });
