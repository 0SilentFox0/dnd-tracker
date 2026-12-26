import { LOCATION_INSIDE_MAX } from '@/lib/constants/campaign/world';
import { prisma } from '@/lib/db';
import { pageFactsSchema } from '@/lib/schemas/campaign/scenario-index';
import { questScope } from '@/lib/server/quests/store';
import { ensureFreshIndex } from '@/lib/server/scenario/index-store';
import type {
    LocationMarkerRow,
    PlayerLocationScope,
} from '@/lib/server/world/location/page-access';
import { readWorldMapDetail, toWorldMarker } from '@/lib/server/world/map/store';
import { collectInside } from '@/lib/utils/world/location/inside';
import type { LocationCollected } from '@/types/campaign/world-location';

async function loadScenes(
    campaignId: string,
    markerId: string
): Promise<NonNullable<LocationCollected['scenes']>> {
    await ensureFreshIndex(campaignId);

    const rows = await prisma.$queryRaw<
        { pageId: string; title: string; facts: unknown }[]
    >`SELECT i."pageId", p.title, i.facts FROM scenario_page_index i JOIN scenario_pages p ON p.id = i."pageId"
    WHERE i."campaignId" = ${campaignId} AND jsonb_path_exists(i.facts, '$.sections[*].refs[*] ? (@.type == "marker" && @.id == $id)', jsonb_build_object('id', ${markerId}::text))
    ORDER BY p."sortOrder" ASC, p.title ASC LIMIT ${LOCATION_INSIDE_MAX}`;

    return rows.flatMap((row) => {
        const parsed = pageFactsSchema.safeParse(row.facts);

        if (!parsed.success) return [];

        const sectionIds = parsed.data.sections
            .filter((s) =>
                s.refs.some((r) => r.type === 'marker' && r.id === markerId)
            )
            .map((s) => s.id);

        return [{ pageId: row.pageId, title: row.title, sectionIds }];
    });
}

/** `scope` is the player's visibility scope; null for the DM, who also gets enemies and scenes. */
export async function loadLocationCollected(
    campaignId: string,
    row: LocationMarkerRow,
    scope: PlayerLocationScope | null
): Promise<LocationCollected> {
    const isZone = row.kind === 'zone';

    const enemyMapIds = [
        ...(isZone ? [row.mapId] : []),
        ...(row.childMap ? [row.childMap.id] : []),
    ];

    const [mapMarkers, quests, enemies, scenes] = await Promise.all([
        scope
            ? scope.mapMarkers
            : isZone
              ? readWorldMapDetail(row.mapId).then((d) => d?.markers ?? [])
              : [],
        prisma.quest.findMany({
            where: { markerId: row.id, ...questScope(campaignId, !scope) },
            select: { id: true, title: true, status: true, visible: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
        scope || enemyMapIds.length === 0
            ? null
            : prisma.worldEnemyPin.findMany({
                  where: { mapId: { in: enemyMapIds } },
                  select: {
                      id: true,
                      name: true,
                      icon: true,
                      mapId: true,
                      x: true,
                      y: true,
                  },
                  orderBy: { createdAt: 'asc' },
              }),
        scope ? null : loadScenes(campaignId, row.id),
    ]);

    return collectInside({
        marker: toWorldMarker(row),
        mapMarkers,
        childMap: row.childMap,
        quests,
        enemies: scope ? null : (enemies ?? []),
        scenes,
        viewer: scope
            ? {
                  isDM: false,
                  visibleIds: scope.visibleIds,
                  allowedMaps: scope.allowedMaps,
              }
            : { isDM: true },
    });
}
