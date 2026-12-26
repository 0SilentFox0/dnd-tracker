import 'server-only';
import { prisma } from '@/lib/db';
import {
    FULL_ROW_TABLES,
    fullRowDigest,
    stampDigest,
} from '@/lib/server/assistant/digest';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

const NAME_MAX = 200;

/** Uncached hash of the content that `about` (the input and the hero rows) names by id or by name; reference content is never copied into intent payloads. */
export async function characterReferenceHash(
    campaignId: string,
    about: unknown
): Promise<string> {
    // a mixed race is stored as "A+B"
    const ids = [
        ...new Set(
            [...collectKeysAndStrings(about)].flatMap((s) =>
                s.length > NAME_MAX ? [] : [s, ...s.split('+')]
            )
        ),
    ];

    const names = [...new Set(ids.map((s) => s.trim().toLowerCase()))];

    const where = {
        campaignId,
        OR: [
            { id: { in: ids } },
            { name: { in: ids, mode: 'insensitive' as const } },
        ],
    };

    const stamps = await Promise.all([
        stampDigest(prisma, 'Race', where),
        stampDigest(prisma, 'GameClass', where),
        stampDigest(prisma, 'Background', where),
        stampDigest(prisma, 'Feat', where),
        stampDigest(prisma, 'MainSkill', where),
    ]);

    const rows = await Promise.all(
        FULL_ROW_TABLES.filter(
            (table) => table !== 'units' && table !== 'campaign_tracks'
        ).map((table) =>
            fullRowDigest(prisma, table, campaignId, { ids, names })
        )
    );

    return requestDigest({ stamps, rows });
}
