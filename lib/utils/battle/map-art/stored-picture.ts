import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { coversMap } from '@/lib/utils/battle/map-art/bake-size';
import { sameEdges, withoutBaked } from '@/lib/utils/battle/map-art/baked-flags';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface BakedOptions {
    /** True for a picture baked now, false for a scene that changed without one; otherwise the picture itself decides. */
    artBaked?: boolean;
    terrainBaked?: boolean;
}

/**
 * The map as it is stored. Only the server says whether the picture is a baked one, and a baked picture stays on the
 * cells it was painted for whatever size the map gets.
 */
export function withStoredPicture<T extends Pick<BattleMapInput, 'map' | 'walls' | 'bars'>>(
    input: T,
    stored: {
        header: Partial<BattleMapConfig>;
        edges(): Pick<BattleMapConfig, 'walls' | 'bars'>;
    },
    opts: BakedOptions = {}
): T {
    const { header } = stored;

    const { terrainAnimUrl } = input.map;

    const { backgroundCols: _cols, backgroundRows: _rows, ...rest } = withoutBaked(input.map);

    const inPlace =
        !opts.artBaked && header.artBaked === true && rest.background === header.background;

    const { backgroundCols, backgroundRows } = inPlace ? header : input.map;

    const map = {
        ...rest,
        ...(backgroundCols !== undefined && { backgroundCols }),
        ...(backgroundRows !== undefined && { backgroundRows }),
    };

    const keeps =
        inPlace &&
        (header.terrainBaked === true ||
            (coversMap(map) &&
                sameEdges(
                    { ...stored.edges(), doors: header.doors },
                    { walls: input.walls, bars: input.bars, doors: input.map.doors }
                )));

    if (!(opts.artBaked ?? keeps)) return { ...input, map };

    const terrainBaked = opts.terrainBaked ?? (keeps && header.terrainBaked === true);

    return {
        ...input,
        map: {
            ...map,
            artBaked: true as const,
            ...(terrainBaked && { terrainBaked: true as const }),
            ...(terrainAnimUrl && { terrainAnimUrl }),
        },
    };
}
