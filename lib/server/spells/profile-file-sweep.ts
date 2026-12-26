import { prisma } from '@/lib/db';
import { profileFileSweep } from '@/lib/server/profiles/file-sweep';
import {
    listSpellProfileFiles,
    removeSpellProfileObjects,
} from '@/lib/supabase/storage/world-map-storage';

export const {
    sweep: sweepOrphanSpellProfileFiles,
    sweepAll: sweepAllOrphanSpellProfileFiles,
} = profileFileSweep({
    log: '[spells] profile file',
    list: listSpellProfileFiles,
    remove: removeSpellProfileObjects,
    referenced: (names) => prisma.$queryRaw<{ name: string }[]>`
        SELECT n.name FROM unnest(${names}::text[]) AS n(name)
        WHERE EXISTS (
            SELECT 1 FROM spell_profiles p
            WHERE position(n.name in p.gallery::text) > 0
               OR position(n.name in p.lore::text) > 0
               OR position(n.name in p.facts::text) > 0)
        OR EXISTS (
            SELECT 1 FROM spell_profiles_base b
            WHERE position(n.name in b.gallery::text) > 0
               OR position(n.name in b.lore::text) > 0
               OR position(n.name in b.facts::text) > 0)`,
    holders: async () => {
        const [spells, profiles, released] = await Promise.all([
            prisma.spell.findMany({
                select: { campaignId: true },
                distinct: ['campaignId'],
            }),
            prisma.spellProfile.findMany({
                select: { campaignId: true },
                distinct: ['campaignId'],
            }),
            prisma.spellProfileRelease.findMany({
                select: { sourceCampaignId: true },
                distinct: ['sourceCampaignId'],
            }),
        ]);

        return [
            spells.map((r) => r.campaignId),
            profiles.map((r) => r.campaignId),
            released.map((r) => r.sourceCampaignId),
        ];
    },
});
