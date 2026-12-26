import { prisma } from '@/lib/db';
import {
    ownedBattleMapBackgroundPath,
    removeBattleMapBackgroundFiles,
} from '@/lib/server/battle-maps/background-upload';
import { objectNamesIn } from '@/lib/server/uploads/object-references';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/storage/battle-map-storage';
import { groupBy } from '@/lib/utils/common/collections';
import { bucketObjectPath } from '@/lib/utils/common/image-url';

type OwnedFile = { url: string; owner: string; name: string };

/** Slides, shows and scenario covers keep any picture of this Storage by its url; a location page takes only files of its own folder. */
const CONTENT_TABLES = ['slide_decks', 'campaign_shows', 'scenario_pages'];

/** A longer search is given up: the files stay for the nightly sweep. */
const SEARCH_TIMEOUT_MS = '3000';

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

/** Which of the files must stay: a map or a battle of any campaign holds the url, since old copies share files with their source, or the folder belongs to another DM. */
const keptFiles = async (
    tx: Pick<typeof prisma, '$queryRaw'>,
    campaignId: string,
    files: OwnedFile[]
): Promise<Set<string>> => {
    const urls = files.map((f) => f.url);

    const rows = await tx.$queryRaw<{ url: string }[]>`
        SELECT c.url
        FROM unnest(${urls}::text[], ${files.map((f) => f.owner)}::text[]) AS c(url, owner)
        WHERE (c.owner <> ${campaignId} AND NOT EXISTS (
            SELECT 1 FROM campaigns a
            JOIN campaigns b ON b."dmUserId" = a."dmUserId"
            WHERE a.id = c.owner AND b.id = ${campaignId}))
        OR c.url IN (
            SELECT unnest(ARRAY[header ->> 'background', header ->> 'terrainAnimUrl'])
            FROM battle_maps
            UNION ALL
            SELECT unnest(ARRAY[h ->> 'background', h ->> 'terrainAnimUrl'])
            FROM (SELECT payload -> 'header' AS h FROM battle_map_versions) AS v
            UNION ALL
            SELECT baked_url FROM battle_map_art
            UNION ALL
            SELECT unnest(ARRAY[baked_url, anim_url])
            FROM terrain_art WHERE battle_map_id IS NOT NULL
            UNION ALL
            SELECT jsonb_path_query(scene, '$.masks[*]') #>> '{}'
            FROM terrain_art WHERE battle_map_id IS NOT NULL
            UNION ALL
            SELECT unnest(ARRAY[map ->> 'background', map ->> 'terrainAnimUrl'])
            FROM battle_scenes
            UNION ALL
            SELECT jsonb_path_query(plan, '$.triggers[*].actions[*].url') #>> '{}'
            FROM battle_scenes)`;

    return new Set(rows.map((r) => r.url));
};

const folderOf = (url: string) =>
    bucketObjectPath(url, BATTLE_MAPS_BUCKET)?.split('/')[0];

/** Best-effort and idempotent: runs after the DB commit, never throws; a file still referenced by any map or version stays. Files in the folder of another campaign are skipped unless `sharedCopies` says the map may be an old copy of one there. */
export async function removeUnreferencedBackgrounds(
    campaignId: string,
    urls: readonly (string | null | undefined)[],
    { sharedCopies = false }: { sharedCopies?: boolean } = {}
): Promise<void> {
    const candidates = [...new Set(urls)].flatMap((url): OwnedFile[] => {
        if (!url) return [];

        const owner = ownedBattleMapBackgroundPath(campaignId, url)
            ? campaignId
            : sharedCopies && folderOf(url);

        const path = owner && ownedBattleMapBackgroundPath(owner, url);

        return path
            ? [{ url, owner, name: path.slice(owner.length + 1) }]
            : [];
    });

    if (candidates.length === 0) return;

    try {
        await prisma.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`battle-map-bg:${campaignId}`})), set_config('statement_timeout', ${SEARCH_TIMEOUT_MS}, true)`;

            const unused: OwnedFile[] = [];

            // the campaign's own rows answer most calls: a save that keeps its background stops here
            for (const file of candidates)
                if (!(await isReferenced(tx, campaignId, file.url)))
                    unused.push(file);

            if (unused.length === 0) return;

            const kept = await keptFiles(tx, campaignId, unused);

            const loose = unused.filter((f) => !kept.has(f.url));

            if (loose.length === 0) return;

            const shown = await objectNamesIn(
                tx,
                CONTENT_TABLES,
                loose.map((f) => f.name)
            );

            const removed = groupBy(
                loose.filter((f) => !shown.has(f.name)),
                (f) => f.owner
            );

            for (const [owner, files] of removed)
                await removeBattleMapBackgroundFiles(
                    owner,
                    files.map((f) => f.url)
                );
        });
    } catch (error) {
        console.warn('[battle-map-background] cleanup failed', error);
    }
}

export const backgroundOf = (header: unknown): string | null => {
    const value = (header as { background?: unknown } | null)?.background;

    return typeof value === 'string' ? value : null;
};
