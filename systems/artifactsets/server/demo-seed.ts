import type { Prisma } from '@prisma/client';

import { demoArtifacts, demoArtifactSet } from './demo-data';

import type { DemoSeedHook } from '@/lib/server/systems/types';

const json = (value: unknown) => value as Prisma.InputJsonValue;

export const artifactSetsDemoSeed: DemoSeedHook = {
    ownedTables: ['artifacts'],
    async reset(tx, { campaignId }) {
        await tx.artifact.deleteMany({ where: { campaignId } });
        await tx.artifactSet.deleteMany({ where: { campaignId } });
    },
    async seed(tx, { campaignId, ids }) {
        const set = demoArtifactSet(ids);

        await tx.artifactSet.create({
            data: {
                id: set.id,
                campaignId,
                name: set.name,
                description: set.description,
                abilities: json(set.abilities),
            },
        });
        await tx.artifact.createMany({
            data: demoArtifacts(ids).map((artifact) => ({
                ...artifact,
                campaignId,
                abilities: json(artifact.abilities),
            })),
        });
    },
};
