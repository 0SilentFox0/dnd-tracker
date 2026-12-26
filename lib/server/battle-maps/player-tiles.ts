import { prisma } from '@/lib/db';
import { getTileChunks } from '@/lib/server/battle-maps/tiles-service';
import { fogModeOf } from '@/lib/utils/battle/fog/participant-visibility';
import { normalizeRevealedRuns } from '@/lib/utils/battle/fog/revealed-runs';
import { rowToMapState } from '@/lib/utils/battle/store/snapshot-state';
import {
    decodeTileLayers,
    hasTileChunks,
} from '@/lib/utils/battle/tiles/decode-layers';
import { revealedTiles } from '@/lib/utils/battle/tiles/revealed-tiles';
import type {
    BattleMapConfig,
    BattleMapRef,
    RevealedRun,
} from '@/types/battle/grid';
import type { BattleMapTileChunks } from '@/types/maps/battle-map';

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

/** The walls of a map under a fog the DM opens by hand reach a player with the scene, cut to what is open */
export const isMapFogged = async (battleIds: string[]): Promise<boolean> =>
    (await revealedIn(battleIds)) !== null;

/**
 * The painted tiles as a player of `battleIds` gets them. Under a fog opened by the DM the hidden
 * tiles and the cells they block stay on the server, which refuses a step into them.
 */
export async function getPlayerTiles(
    mapId: string,
    version: number,
    battleIds: string[]
): Promise<BattleMapTileChunks | null> {
    const chunks = await getTileChunks(mapId, version);

    if (!chunks) return null;

    const revealed = hasTileChunks(decodeTileLayers(chunks))
        ? await revealedIn(battleIds)
        : null;

    if (!revealed) return { version, chunks };

    return { version, chunks: revealedTiles(chunks, revealed), fogged: true };
}

export async function getSceneTiles(
    { mapId, version }: BattleMapRef,
    viewer: { battleId: string; isDM: boolean }
): Promise<BattleMapTileChunks | null> {
    if (!viewer.isDM) return getPlayerTiles(mapId, version, [viewer.battleId]);

    const chunks = await getTileChunks(mapId, version);

    return chunks && { version, chunks };
}
