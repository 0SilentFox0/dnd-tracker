import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { prisma } from '@/lib/db';
import { getTileChunks } from '@/lib/server/battle-maps/tiles-service';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { normalizeRevealedRuns } from '@/lib/utils/battle/fog/revealed-runs';
import { rowToMapState } from '@/lib/utils/battle/store/snapshot-state';
import {
    decodeTileLayers,
    hasTileChunks,
} from '@/lib/utils/battle/tiles/decode-layers';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import { revealedTiles } from '@/lib/utils/battle/tiles/revealed-tiles';
import type {
    BattleMapConfig,
    BattleMapRef,
    RevealedRun,
} from '@/types/battle-grid';
import type { BattleMapTileChunks } from '@/types/battle-map';

/** What the DM has revealed in any of the battles; null = one of them hides nothing the server knows of. */
async function revealedIn(battleIds: string[]): Promise<RevealedRun[] | null> {
    const battles = await prisma.battleScene.findMany({
        where: { id: { in: battleIds } },
        select: {
            map: true,
            mapState: {
                select: { removedEdges: true, doors: true, fog: true },
            },
        },
    });

    const fogs = battles.map((battle) => {
        const map = battle.map as BattleMapConfig | null;

        const fog = rowToMapState(battle.mapState)?.fog;

        return fogModeOf({ map, fog }) === 'reveal' ? fog : undefined;
    });

    return fogs.length > 0 && fogs.every((fog) => !!fog)
        ? normalizeRevealedRuns(fogs.flatMap((fog) => fog?.revealed ?? []))
        : null;
}

/**
 * The painted tiles as a player of `battleIds` gets them. Under a fog opened by the DM the hidden
 * tiles stay on the server; the cells they block are sent, movement is counted on the client too.
 */
export async function getPlayerTiles(
    mapId: string,
    version: number,
    battleIds: string[]
): Promise<BattleMapTileChunks | null> {
    const chunks = await getTileChunks(mapId, version);

    if (!chunks) return null;

    const decoded = decodeTileLayers(chunks);

    const revealed = hasTileChunks(decoded) ? await revealedIn(battleIds) : null;

    if (!revealed) return { version, chunks };

    const size = await prisma.battleMap.findUniqueOrThrow({
        where: { id: mapId },
        select: { cols: true, rows: true },
    });

    const { blocked } = deriveTileCells(
        { chunks: decoded, ...size, version },
        TILE_BY_ID,
        { skipUnknown: true }
    );

    return {
        version,
        chunks: revealedTiles(chunks, revealed),
        fogged: { blocked: [...blocked] },
    };
}

export async function getSceneTiles(
    { mapId, version }: BattleMapRef,
    viewer: { battleId: string; isDM: boolean }
): Promise<BattleMapTileChunks | null> {
    if (!viewer.isDM) return getPlayerTiles(mapId, version, [viewer.battleId]);

    const chunks = await getTileChunks(mapId, version);

    return chunks && { version, chunks };
}
