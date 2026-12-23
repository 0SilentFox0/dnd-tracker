import { prisma } from '@/lib/db';
import {
    ownedBattleMapBackgroundPath,
    removeBattleMapBackgroundFiles,
} from '@/lib/server/battle-maps/background-upload';

const isInPlan = async (
    tx: Pick<typeof prisma, '$queryRaw'>,
    campaignId: string,
    url: string
) => {
    const rows = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM battle_scenes
        WHERE "campaignId" = ${campaignId}
          AND plan IS NOT NULL
          AND jsonb_path_exists(
              plan,
              '$.triggers[*].actions[*] ? (@.type == "background" && @.url == $url)',
              jsonb_build_object('url', ${url}::text)
          )
        LIMIT 1`;

    return rows.length > 0;
};

const isReferenced = async (
    tx: Pick<
        typeof prisma,
        | 'battleMap'
        | 'battleMapVersion'
        | 'battleMapArt'
        | 'terrainArt'
        | 'battleScene'
        | '$queryRaw'
    >,
    campaignId: string,
    url: string
) =>
    !!(
        (await tx.battleMap.findFirst({
            where: {
                campaignId,
                OR: [
                    { header: { path: ['background'], equals: url } },
                    { header: { path: ['terrainAnimUrl'], equals: url } },
                ],
            },
            select: { id: true },
        })) ||
        (await tx.battleMapVersion.findFirst({
            where: {
                map: { campaignId },
                OR: [
                    { payload: { path: ['header', 'background'], equals: url } },
                    { payload: { path: ['header', 'terrainAnimUrl'], equals: url } },
                ],
            },
            select: { mapId: true },
        })) ||
        (await tx.terrainArt.findFirst({
            where: {
                battleMap: { campaignId },
                OR: [
                    { bakedUrl: url },
                    { animUrl: url },
                    { scene: { path: ['masks'], array_contains: [url] } },
                ],
            },
            select: { id: true },
        })) ||
        (await tx.battleMapArt.findFirst({
            where: { map: { campaignId }, bakedUrl: url },
            select: { mapId: true },
        })) ||
        // a battle detached from its library map keeps the map inline
        (await tx.battleScene.findFirst({
            where: {
                campaignId,
                OR: [
                    { map: { path: ['background'], equals: url } },
                    { map: { path: ['terrainAnimUrl'], equals: url } },
                ],
            },
            select: { id: true },
        })) ||
        (await isInPlan(tx, campaignId, url))
    );

/** Best-effort and idempotent: runs after the DB commit, never throws; a file still referenced by any map or version stays. */
export async function removeUnreferencedBackgrounds(
    campaignId: string,
    urls: readonly (string | null | undefined)[]
): Promise<void> {
    const candidates = [
        ...new Set(
            urls.filter(
                (url): url is string =>
                    !!url && !!ownedBattleMapBackgroundPath(campaignId, url)
            )
        ),
    ];

    if (candidates.length === 0) return;

    try {
        await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`battle-map-bg:${campaignId}`}))`;

            const unused: string[] = [];

            for (const url of candidates)
                if (!(await isReferenced(tx, campaignId, url)))
                    unused.push(url);

            if (unused.length)
                await removeBattleMapBackgroundFiles(campaignId, unused);
        });
    } catch (error) {
        console.warn('[battle-map-background] cleanup failed', error);
    }
}

export const backgroundOf = (header: unknown): string | null => {
    const value = (header as { background?: unknown } | null)?.background;

    return typeof value === 'string' ? value : null;
};
