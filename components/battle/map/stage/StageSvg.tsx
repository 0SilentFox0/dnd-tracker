import dynamic from 'next/dynamic';

import { ArtLightsLayer } from '../art/ArtLightsLayer';
import type { ArtPreviewState } from '../battle-map-types';
import { EdgeEditor } from '../edges/EdgeEditor';
import { MapSensorsLayer } from '../fog/MapSensorsLayer';
import {
    type GridCellActions,
    GridLayer,
    type GridScene,
} from '../grid/GridLayer';
import { DoorsLayer } from '../layers/DoorsLayer';
import { HoverPath, HoverTemplate } from '../layers/HoverLayers';
import { StrokeLayer } from '../layers/MapLayers';
import { WallsLayer } from '../layers/WallsLayer';
import { ZonesLayer } from '../layers/ZonesLayer';
import { LookLayer } from '../look/LookLayer';
import type { MapStageProps } from '../map-stage-types';
import type { PlacedToken } from '../tokens/useMapStageTokens';
import { StageSheet } from './StageSheet';
import { useSeenMarks } from './useSeenMap';

import { modeUiOf } from '@/components/battle/modes';
import { gridOf } from '@/lib/utils/battle/grid';
import { wallThicknessOf } from '@/lib/utils/canvas/map-art/paint-walls';

const ArtStampsLayer = dynamic(
    () => import('../art/ArtStampsLayer').then((m) => m.ArtStampsLayer),
    { ssr: false }
);

interface Props
    extends Pick<
        MapStageProps,
        'map' | 'view' | 'editing' | 'layout' | 'interaction'
    > {
    scene: {
        grid: GridScene;
        cellActions: GridCellActions;
        placed: PlacedToken[];
        art: ArtPreviewState | null;
        hazardFx: boolean;
    };
}

/** The vector layers of the stage, bottom to top: grid, zones, walls, doors, editors, mode, hover. */
export function StageSvg({
    map,
    view,
    editing,
    layout,
    interaction,
    scene,
}: Props) {
    const { size, pxPerUnit, detail, rotated } = layout;

    const { painting, preview, svgRef, onStrokeStart, wasDragged } =
        interaction;

    const {
        mode: modeTools,
        look,
        edges,
        doors: doorsTool,
        doorLocks,
        fog,
        art,
    } = editing;

    const ui = modeUiOf(map);

    const grid = gridOf(map);

    const marks = useSeenMarks(view?.marks, editing);

    const doorPress =
        doorsTool && !painting && !edges && !look && !modeTools?.toolActive
            ? doorsTool.press
            : undefined;

    return (
        <StageSheet detail={detail}>
        <svg
            ref={svgRef}
            className="absolute inset-0 h-full w-full"
            viewBox={`0 0 ${size.width} ${size.height}`}
            preserveAspectRatio="none"
            data-fx-grid=""
            data-grid={grid}
            data-cols={map.cols}
            data-rows={map.rows}
        >
            <GridLayer
                map={map}
                marks={marks}
                range={view?.range}
                cellActions={scene.cellActions}
                onStrokeStart={painting ? onStrokeStart : undefined}
                scene={scene.grid}
                hazardFx={scene.hazardFx}
            />
            {view?.zones && <ZonesLayer grid={grid} zones={view.zones} />}
            <WallsLayer map={map} ghost={edges?.ghost} />
            {map.doors && Object.keys(map.doors).length > 0 && (
                <DoorsLayer
                    doors={map.doors}
                    grid={grid}
                    pxPerUnit={pxPerUnit * detail}
                    rotated={rotated}
                    showLock={doorsTool?.showLock ?? doorLocks ?? false}
                    thickness={wallThicknessOf(scene.art?.scene ?? {})}
                    onPress={doorPress}
                />
            )}
            {art?.lights && (
                <ArtLightsLayer
                    lights={art.scene.lights}
                    editing={art.lights}
                />
            )}
            {art?.stamps && (
                <ArtStampsLayer
                    stamps={art.scene.stamps}
                    map={map}
                    editing={art.stamps}
                    wasDragged={wasDragged}
                />
            )}
            {ui?.MapLayers && (
                <ui.MapLayers
                    map={map}
                    view={view?.mode ?? null}
                    rotated={rotated}
                    editing={modeTools?.toolActive ? modeTools.raw : null}
                />
            )}
            {look && <LookLayer grid={grid} editing={look} rotated={rotated} />}
            <HoverTemplate grid={grid} view={view} />
            {painting && (
                <StrokeLayer
                    grid={grid}
                    preview={preview}
                    pending={view?.pendingStroke}
                />
            )}
            {fog?.sensors && <MapSensorsLayer eyes={fog.sensors} grid={grid} />}
            {edges && <EdgeEditor map={map} editing={edges} />}
            <HoverPath grid={grid} view={view} placed={scene.placed} />
        </svg>
        </StageSheet>
    );
}
