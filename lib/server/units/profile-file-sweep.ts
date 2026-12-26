import { prisma } from '@/lib/db';
import { profileFileSweep } from '@/lib/server/profiles/file-sweep';
import {
    listUnitProfileFiles,
    removeUnitProfileObjects,
} from '@/lib/supabase/storage/world-map-storage';

export const {
    sweep: sweepOrphanUnitProfileFiles,
    sweepAll: sweepAllOrphanUnitProfileFiles,
} = profileFileSweep({
    log: '[units] profile file',
    list: listUnitProfileFiles,
    remove: removeUnitProfileObjects,
    referenced: (names) => prisma.$queryRaw<{ name: string }[]>`
        SELECT n.name FROM unnest(${names}::text[]) AS n(name)
        WHERE EXISTS (
            SELECT 1 FROM unit_profiles p
            WHERE position(n.name in p.gallery::text) > 0
               OR position(n.name in p.lore::text) > 0
               OR position(n.name in p.facts::text) > 0)
        OR EXISTS (
            SELECT 1 FROM unit_profiles_base b
            WHERE position(n.name in b.gallery::text) > 0
               OR position(n.name in b.lore::text) > 0
               OR position(n.name in b.facts::text) > 0)`,
    holders: async () => {
        const [units, profiles, released] = await Promise.all([
            prisma.unit.findMany({
                select: { campaignId: true },
                distinct: ['campaignId'],
            }),
            prisma.unitProfile.findMany({
                select: { campaignId: true },
                distinct: ['campaignId'],
            }),
            prisma.unitProfileRelease.findMany({
                select: { sourceCampaignId: true },
                distinct: ['sourceCampaignId'],
            }),
        ]);

        return [
            units.map((r) => r.campaignId),
            profiles.map((r) => r.campaignId),
            released.map((r) => r.sourceCampaignId),
        ];
    },
});
