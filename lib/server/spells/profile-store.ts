import { prisma } from '@/lib/db';
import { profileStore, releasedAt } from '@/lib/server/profiles/store';

const key = (campaignId: string, spellId: string) => ({
    campaignId_spellId: { campaignId, spellId },
});

export const {
    empty: emptySpellProfile,
    read: readSpellProfile,
    readVersion: readSpellProfileVersion,
    save: saveSpellProfile,
} = profileStore({
    named: (spellId) => ({ spellId }),
    find: (campaignId, id) =>
        prisma.spellProfile.findUnique({ where: key(campaignId, id) }),
    findVersion: (campaignId, id) =>
        prisma.spellProfile.findUnique({
            where: key(campaignId, id),
            select: { version: true },
        }),
    findBase: (campaignId) =>
        prisma.campaign.findUnique({
            where: { id: campaignId },
            select: { baseSourceId: true, baseVersion: true },
        }),
    findReleased: (sourceCampaignId, spellId, version) =>
        prisma.spellProfileRelease.findFirst({
            where: { sourceCampaignId, spellId, ...releasedAt(version) },
        }),
    create: (campaignId, spellId, data) =>
        prisma.spellProfile.create({ data: { campaignId, spellId, ...data } }),
    update: (campaignId, id, expectedVersion, data) =>
        prisma.spellProfile.update({
            where: { ...key(campaignId, id), version: expectedVersion },
            data: { ...data, version: { increment: 1 } },
        }),
});
