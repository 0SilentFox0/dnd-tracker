import { prisma } from '@/lib/db';
import { profileStore, releasedAt } from '@/lib/server/profiles/store';

const key = (campaignId: string, unitId: string) => ({
    campaignId_unitId: { campaignId, unitId },
});

export const {
    empty: emptyUnitProfile,
    read: readUnitProfile,
    readVersion: readUnitProfileVersion,
    save: saveUnitProfile,
} = profileStore({
    named: (unitId) => ({ unitId }),
    find: (campaignId, id) =>
        prisma.unitProfile.findUnique({ where: key(campaignId, id) }),
    findVersion: (campaignId, id) =>
        prisma.unitProfile.findUnique({
            where: key(campaignId, id),
            select: { version: true },
        }),
    findBase: (campaignId) =>
        prisma.campaign.findUnique({
            where: { id: campaignId },
            select: { baseSourceId: true, baseVersion: true },
        }),
    findReleased: (sourceCampaignId, unitId, version) =>
        prisma.unitProfileRelease.findFirst({
            where: { sourceCampaignId, unitId, ...releasedAt(version) },
        }),
    create: (campaignId, unitId, data) =>
        prisma.unitProfile.create({ data: { campaignId, unitId, ...data } }),
    update: (campaignId, id, expectedVersion, data) =>
        prisma.unitProfile.update({
            where: { ...key(campaignId, id), version: expectedVersion },
            data: { ...data, version: { increment: 1 } },
        }),
});
