import { prisma } from '@/lib/server/systems/kit';
import { defineContextExt } from '@/lib/utils/battle/types/context-ext';

export type ArtifactSetBattleMaps = {
    artifactSetsById: Record<
        string,
        {
            id: string;
            name: string;
            setBonus: unknown;
            icon?: string | null;
            abilities?: unknown;
        }
    >;
    artifactSetMemberIds: Record<string, string[]>;
};

export const artifactSetContext =
    defineContextExt<ArtifactSetBattleMaps>('artifactsets');

export async function loadArtifactSetBattleMaps(
    campaignId: string,
    setIds: string[]
): Promise<ArtifactSetBattleMaps> {
    const empty: ArtifactSetBattleMaps = {
        artifactSetsById: {},
        artifactSetMemberIds: {},
    };

    if (setIds.length === 0) return empty;

    const [sets, memberRows] = await Promise.all([
        prisma.artifactSet.findMany({
            where: { campaignId, id: { in: setIds } },
        }),
        prisma.artifact.findMany({
            where: { campaignId, setId: { in: setIds } },
            select: { id: true, setId: true },
        }),
    ]);

    const artifactSetsById: ArtifactSetBattleMaps['artifactSetsById'] = {};

    for (const s of sets) {
        artifactSetsById[s.id] = {
            id: s.id,
            name: s.name,
            setBonus: s.setBonus,
            icon: s.icon ?? null,
            abilities: s.abilities,
        };
    }

    const artifactSetMemberIds: ArtifactSetBattleMaps['artifactSetMemberIds'] =
        {};

    for (const r of memberRows) {
        if (!r.setId) continue;

        if (!artifactSetMemberIds[r.setId]) artifactSetMemberIds[r.setId] = [];

        artifactSetMemberIds[r.setId].push(r.id);
    }

    return { artifactSetsById, artifactSetMemberIds };
}
