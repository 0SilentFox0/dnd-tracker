import { prisma } from '@/lib/db';
import { profileFileSweep } from '@/lib/server/profiles/file-sweep';
import {
    listLoreFiles,
    removeLoreObjects,
} from '@/lib/supabase/storage/world-map-storage';

export const {
    sweep: sweepOrphanLoreFiles,
    sweepAll: sweepAllOrphanLoreFiles,
} = profileFileSweep({
    log: '[lore] file',
    list: listLoreFiles,
    remove: removeLoreObjects,
    referenced: (names) => prisma.$queryRaw<{ name: string }[]>`
        SELECT n.name FROM unnest(${names}::text[]) AS n(name)
        WHERE EXISTS (
            SELECT 1 FROM campaign_lore l
            WHERE position(n.name in l.chapters::text) > 0)`,
    holders: async () => {
        const rows = await prisma.campaignLore.findMany({
            select: { campaignId: true },
        });

        return [rows.map((r) => r.campaignId)];
    },
});
