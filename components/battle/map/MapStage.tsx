'use client';

import { memo, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';

import { ArtCanvas } from './art/ArtCanvas';
import { ArtLightsLayer } from './art/ArtLightsLayer';
import { LightingCanvas } from './art/LightingCanvas';
import { DoorMenu } from './edges/DoorMenu';
import { EdgeEditor } from './edges/EdgeEditor';
import { FogWindowContext } from './fog/fog-window-context';
import { MapFogLayer } from './fog/MapFogLayer';
import { MapSensorsLayer } from './fog/MapSensorsLayer';
import { type GridCellActions, GridLayer } from './grid/GridLayer';
import { MapPathPreview } from './grid/MapPathPreview';
import { HazardFxCanvas } from './hazard-fx/HazardFxCanvas';
import { HazardTags } from './hazard-fx/HazardTags';
import { SegmentBars } from './hazard-fx/SegmentBars';
import { DoorsLayer } from './layers/DoorsLayer';
import { MapBackground } from './layers/MapBackground';
import { StrokeLayer, TemplateLayer } from './layers/MapLayers';
import { MapTokensLayer } from './layers/MapTokensLayer';
import { TerrainAnimLayer } from './layers/TerrainAnimLayer';
import { WallsLayer } from './layers/WallsLayer';
import { ZonesLayer } from './layers/ZonesLayer';
import { LookLayer } from './look/LookLayer';
import { MapEffectsLayer } from './tiles/MapEffectsLayer';
import { TileCanvas } from './tiles/TileCanvas';
import { RangedHint } from './tokens/RangedHint';
import { useMapStageTokens } from './tokens/useMapStageTokens';
import type { ArtPreviewState } from './battle-map-types';
import type { MapStageProps } from './map-stage-types';

import { modeUiOf } from '@/components/battle/modes';
import { useCarriedLights, useLightEmitters } from '@/lib/hooks/battle';
import {
    cellKey,
    cellsOf,
    gridMetrics,
    gridOf,
    mapPixelSize,
    showsBackground,
    unitOf,
} from '@/lib/utils/battle/grid';
import { manualLightsOf } from '@/lib/utils/battle/look/lights';
import { cachedArtScene } from '@/lib/utils/battle/look/scene-cache';
import { ambientLevelOf, artLightsToMapLights } from '@/lib/utils/battle/map-art/dynamic-light';
import { isDimmed } from '@/lib/utils/battle/vision/lit-sees';
import { wallThicknessOf } from '@/lib/utils/canvas/map-art/paint-walls';
import type { BattleMapConfig } from '@/types/battle-grid';

const ArtStampsLayer = dynamic(
    () => import('./art/ArtStampsLayer').then((m) => m.ArtStampsLayer),
    { ssr: false }
);

export type {
    MapStageEditing,
    MapStageInteraction,
    MapStageLayout,
    MapStageProps,
} from './map-stage-types';

function MapStageImpl({
    map,
    participants,
    view,
    actions,
    editing,
    layout,
    interaction,
}: MapStageProps) {
    const { win, size, pxPerUnit, rotated, phone } = layout;

    const { tiles, window: gridWindow } = layout;

    const { painting, preview, svgRef, onStrokeStart, wasDragged } =
        interaction;

    const {
        clickableBlocked,
        showBlocked,
        mode: modeTools,
        look,
        edges,
        doors: doorsTool,
        doorLocks,
        dmView = false,
        fog,
        fogActive,
        showDefaultBackground = true,
        art,
    } = editing;

    const doorPress =
        doorsTool && !painting && !edges && !look && !modeTools?.toolActive
            ? doorsTool.press
            : undefined;

    const menuDoor = doorsTool?.menu ? map.doors?.[doorsTool.menu] : undefined;

    const [fxLive, setFxLive] = useState(false);

    const ui = modeUiOf(map);

    const lookScene = art ? null : cachedArtScene(map);

    const modeScene = useMemo(
        () => (art ? null : (ui?.artScene?.(map) ?? lookScene)),
        [art, ui, map, lookScene]
    );

    const stageArt = useMemo<ArtPreviewState | null>(
        () =>
            art ??
            (modeScene
                ? { mapId: 'mode', scene: modeScene, revision: 0 }
                : null),
        [art, modeScene]
    );

    const emitters = useLightEmitters(participants, map);

    const carried = useCarriedLights(participants, emitters, map, view?.cellFeet);

    const lightMap = useMemo<BattleMapConfig>(() => {
        const base = art
            ? {
                  ...map,
                  lights: artLightsToMapLights(art.scene.lights, map),
                  ambientLight: ambientLevelOf(art.scene.ambient.darkness),
              }
            : map;

        return carried.length && isDimmed(base)
            ? { ...base, lights: [...manualLightsOf(base), ...carried] }
            : base;
    }, [art, map, carried]);

    const grid = gridOf(map);

    const { colStep, rowStep } = gridMetrics(grid);

    const cellPx = unitOf(pxPerUnit);

    const modeView = view?.mode;

    const round = view?.round;

    const onCellClick = actions?.onCellClick;

    const onCellHover = actions?.onCellHover;

    const reachSearch = view?.reach?.search;

    const through = useMemo(
        () =>
            reachSearch
                ? [...reachSearch.parent.keys()].filter(
                      (k) => !reachSearch.cost.has(k)
                  )
                : undefined,
        [reachSearch]
    );

    const cellFeet = view?.cellFeet;

    const gridScene = useMemo(
        () => ({
            round,
            rotated,
            clickableBlocked,
            showBlocked,
            window: gridWindow,
            through,
            light: { emitters, cellFeet },
        }),
        [
            round,
            rotated,
            clickableBlocked,
            showBlocked,
            gridWindow,
            through,
            emitters,
            cellFeet,
        ]
    );

    const { placed, onTokenClick, onTokenHover, movingId, from } =
        useMapStageTokens({
            map,
            participants,
            viewers: editing.lightViewers,
            view,
            actions,
            size,
            pxPerUnit,
            wasDragged,
        });

    const dragCells = useMemo(() => {
        const mover = movingId
            ? placed.find((x) => x.p.basicInfo.id === movingId)
            : undefined;

        return mover ? new Set(cellsOf(mover.p, grid).map(cellKey)) : undefined;
    }, [movingId, placed, grid]);

    const cellActions = useMemo<GridCellActions>(
        () => ({
            onCellClick,
            onCellHover: fogActive ? undefined : onCellHover,
            wasDragged,
            svgRef,
            tokenDrag: fogActive ? undefined : dragCells,
        }),
        [fogActive, onCellClick, onCellHover, wasDragged, svgRef, dragCells]
    );

    const trajectory = view?.trajectory ?? null;

    const tokensState = {
        rotated,
        painting,
        passAll:
            painting ||
            !!edges ||
            !!look ||
            !!modeTools?.toolActive ||
            !!fogActive,
        movingId,
    };

    const tokensHandlers = { onTokenClick, onTokenHover };

    return (
        <div
            className="absolute"
            style={{
                left: -win.x * colStep * pxPerUnit,
                top: -win.y * rowStep * pxPerUnit,
                width: size.width * pxPerUnit,
                height: size.height * pxPerUnit,
            }}
        >
            <div
                data-map-backing
                className="pointer-events-none absolute inset-0 bg-black"
            />
            <div data-map-bleed-source className="contents">
                {stageArt && (
                    <ArtCanvas map={map} art={stageArt} cellPx={cellPx} />
                )}
                {!stageArt && showsBackground(map, showDefaultBackground) && (
                    <MapBackground
                        map={map}
                        cellPx={cellPx}
                        phone={phone}
                        rotated={rotated}
                    />
                )}
                {!stageArt && map.artBaked && map.terrainAnimUrl && (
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
            <HazardFxCanvas
                map={map}
                isDM={dmView}
                phone={phone}
                visibleCells={
                    fog && !dmView && fog.mode !== 'off' ? fog.visible : null
                }
                onLive={setFxLive}
            />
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
                    marks={view?.marks}
                    range={view?.range}
                    cellActions={cellActions}
                    onStrokeStart={painting ? onStrokeStart : undefined}
                    scene={gridScene}
                    hazardFx={fxLive}
                />
                {view?.zones && <ZonesLayer grid={grid} zones={view.zones} />}
                <WallsLayer map={map} ghost={edges?.ghost} />
                {map.doors && Object.keys(map.doors).length > 0 && (
                    <DoorsLayer
                        doors={map.doors}
                        grid={grid}
                        pxPerUnit={pxPerUnit}
                        rotated={rotated}
                        showLock={doorsTool?.showLock ?? doorLocks ?? false}
                        thickness={wallThicknessOf(stageArt?.scene ?? {})}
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
                        view={modeView ?? null}
                        rotated={rotated}
                        editing={modeTools?.toolActive ? modeTools.raw : null}
                    />
                )}
                {look && <LookLayer grid={grid} editing={look} rotated={rotated} />}
                <TemplateLayer
                    grid={grid}
                    marks={view?.marks}
                    aim={view?.aim}
                    pulseFrom={view?.pulseFrom}
                />
                {painting && (
                    <StrokeLayer
                        grid={grid}
                        preview={preview}
                        pending={view?.pendingStroke}
                    />
                )}
                {fog?.sensors && <MapSensorsLayer eyes={fog.sensors} grid={grid} />}
                {edges && <EdgeEditor map={map} editing={edges} />}
                <MapPathPreview grid={grid} preview={view?.pathPreview} />
                {from && trajectory && (
                    <RangedHint
                        grid={grid}
                        from={from.box}
                        trajectory={trajectory}
                    />
                )}
            </svg>
            {fxLive && dmView && !phone && !rotated && round !== undefined && (
                <HazardTags map={map} round={round} cellPx={cellPx} />
            )}
            <SegmentBars map={map} cellPx={cellPx} />
            <LightingCanvas
                map={lightMap}
                css={mapPixelSize(map, cellPx, grid)}
            />
            {fog && (
                <FogWindowContext.Provider value={gridWindow}>
                    <MapFogLayer map={map} cellPx={cellPx} {...fog} />
                </FogWindowContext.Provider>
            )}
            {doorsTool?.menu && menuDoor && (
                <DoorMenu
                    edge={doorsTool.menu}
                    grid={grid}
                    door={menuDoor}
                    pxPerUnit={pxPerUnit}
                    rotated={rotated}
                    tool={doorsTool}
                />
            )}
            <MapTokensLayer
                placed={placed}
                view={view}
                actions={actions}
                state={tokensState}
                handlers={tokensHandlers}
            />
            {tiles && (
                <MapEffectsLayer
                    chunks={tiles.chunks}
                    window={gridWindow}
                    map={map}
                    cellPx={cellPx}
                />
            )}
        </div>
    );
}

export const MapStage = memo(MapStageImpl);
