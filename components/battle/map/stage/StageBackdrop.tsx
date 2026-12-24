import { ArtCanvas } from '../art/ArtCanvas';
import type { ArtPreviewState } from '../battle-map-types';
import { MapBackground } from '../layers/MapBackground';
import { TerrainAnimLayer } from '../layers/TerrainAnimLayer';
import type { MapStageLayout } from '../map-stage-types';
import { TileCanvas } from '../tiles/TileCanvas';

import { showsBackground } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

interface Props {
    map: BattleMapConfig;
    art: ArtPreviewState | null;
    layout: MapStageLayout;
    cellPx: number;
    showDefault: boolean;
}

/** Everything `MapBleed` copies into the blurred edge: art or background, baked animation, tiles. */
export function StageBackdrop({
    map,
    art,
    layout,
    cellPx,
    showDefault,
}: Props) {
    const { phone, rotated, tiles, window: gridWindow } = layout;

    return (
        <div data-map-bleed-source className="contents">
            {art && <ArtCanvas map={map} art={art} cellPx={cellPx} />}
            {!art && showsBackground(map, showDefault) && (
                <MapBackground
                    map={map}
                    cellPx={cellPx}
                    phone={phone}
                    rotated={rotated}
                />
            )}
            {!art && map.artBaked && map.terrainAnimUrl && (
                <TerrainAnimLayer map={map} cellPx={cellPx} />
            )}
            {tiles && (
                <TileCanvas
                    tiles={tiles}
                    viewport={gridWindow}
                    cellPx={cellPx}
                />
            )}
        </div>
    );
}
