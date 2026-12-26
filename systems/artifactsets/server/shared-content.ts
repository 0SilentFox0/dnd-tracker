import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/server/systems/kit';
import type {
    ContentKindServer,
    ExportQuery,
} from '@/lib/server/systems/types';
import { ownerAbilities } from '@/lib/utils/systems-kit/ability-sources';

export const ARTIFACT_SET_REF: NonNullable<ContentKindServer['ref']> = {
    name: 'artifactSet',
    message: API_ERRORS.FOREIGN_ARTIFACT_SET,
    count: (campaignId, ids) =>
        prisma.artifactSet.count({ where: { campaignId, id: { in: ids } } }),
};

export async function exportArtifactSets(query: ExportQuery) {
    const sets = await prisma.artifactSet.findMany(query);

    const members = await prisma.artifact.findMany({
        where: {
            campaignId: query.where.campaignId,
            setId: { in: sets.map((r) => r.id) },
        },
        select: { id: true, setId: true },
        orderBy: { createdAt: 'asc' },
    });

    return sets.map((r) => ({
        ...r,
        abilities: ownerAbilities(r),
        artifactIds: members.filter((a) => a.setId === r.id).map((a) => a.id),
    }));
}
