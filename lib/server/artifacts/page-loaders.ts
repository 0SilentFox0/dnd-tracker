import { prisma } from '@/lib/db';

export const listArtifactSetOptions = (campaignId: string) =>
    prisma.artifactSet.findMany({
        where: { campaignId },
        select: { id: true, name: true },
        orderBy: { createdAt: 'desc' },
    });

export const findArtifactRow = (campaignId: string, artifactId: string) =>
    prisma.artifact.findFirst({ where: { id: artifactId, campaignId } });
