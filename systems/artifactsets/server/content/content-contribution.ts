import { prisma, type SystemContentServer } from '@/lib/server/systems/kit';
import { OwnerKind } from '@/lib/utils/battle/kit';

export const ARTIFACTSETS_CONTENT: SystemContentServer = {
    abilityOwners: {
        [OwnerKind.artifactSet]: {
            contentKind: 'artifact-sets',
            order: 40,
            load: (where) =>
                prisma.artifactSet.findMany({
                    where,
                    select: { id: true, name: true },
                }),
            find: (where) => prisma.artifactSet.findFirst({ where }),
            loadAll: (where) =>
                prisma.artifactSet.findMany({
                    where,
                    select: { id: true, name: true, abilities: true },
                }),
        },
    },
    embeds: {
        artifactSet: {
            host: 'artifacts',
            as: 'artifactSet',
            column: 'setId',
            load: ({ campaignId, ids, brief }) =>
                prisma.artifactSet.findMany({
                    where: { campaignId, id: { in: ids } },
                    ...(brief && { select: { id: true, name: true } }),
                }),
        },
    },
    mediaKinds: { 'artifact-sets': 'icon' },
};
