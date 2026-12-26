'use client';

import { useMemo, useRef } from 'react';

import { MapCameraControls } from './camera/MapCameraControls';
import { MapMinimap } from './camera/MapMinimap';
import { useBattleMapCamera } from './camera/useBattleMapCamera';
import { MapBleed } from './layers/MapBleed';
import { MapTransformLayers } from './layers/MapTransformLayers';
import { coversMap, useHiddenCells } from './stage/useSeenMap';
import { useStageEditing } from './stage/useStageEditing';
import { useStageLayout } from './stage/useStageLayout';
import { ATTACK_CURSOR } from './tokens/attack-cursors';
import { WeatherLayer } from './weather/WeatherLayer';
import type {
    BattleMapEditing,
    BattleMapLook,
    BattleMapProps,
} from './battle-map-types';
import { MapStage } from './MapStage';
import { type BattleMapFrame, useBattleMapFrame } from './useBattleMapFrame';

import './battle-map.css';
import { modeUiOf } from '@/components/battle/modes';
import { InHudHost } from '@/components/battle/scene/layout/grid/InHudHost';
import {
    useMapHover,
    useMapPainting,
    useMapReveal,
    useScrollToCurrent,
} from '@/lib/hooks/battle';
import { useElementSize } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { minimapViewport } from '@/lib/utils/battle/camera';
import { gridOf } from '@/lib/utils/battle/grid';
import { drawnParticipants } from '@/lib/utils/battle/view';
import type { BattleMapActions, BattleMapView } from '@/types/battle/grid';

export type { BattleMapActions, BattleMapView };
export type { BattleMapEditing, BattleMapLook, BattleMapProps };

const NO_EDITING: BattleMapEditing = {};

const NO_LOOK: BattleMapLook = {};

/** A map larger than the screen scrolls; centring would clip its edge; scrollbar gutter reserved so the width doesn't jump. */
const outerClass = (
    { cameraMode, scrolls, scrollsX, scrollsY }: BattleMapFrame,
    phone: boolean
) => {
    if (cameraMode) return 'items-center justify-center';

    return cn(
        phone || scrolls ? 'overflow-auto' : 'overflow-hidden',
        phone && '[scrollbar-gutter:stable]',
        scrollsX ? 'justify-start' : 'justify-center',
        scrollsY ? 'items-start' : phone ? 'items-end' : 'items-center'
    );
};

/** A swipe goes to the browser for scrolling only; zoom, pinch and terrain strokes are ours */
const touchClass = (
    { cameraMode, scrolls, scrollsX, scrollsY }: BattleMapFrame,
    idle: boolean
) =>
    !cameraMode && scrolls && idle
        ? cn(scrollsX && 'touch-pan-x', scrollsY && 'touch-pan-y')
        : 'touch-none';

const viewportClass = (
    touch: string,
    attackCursor: keyof typeof ATTACK_CURSOR | undefined
) =>
    cn(
        'relative shrink-0 overflow-hidden bg-black select-none',
        touch,
        // the weapon cursor must beat the inline cursor: pointer on cells and tokens
        attackCursor && 'cursor-(--attack-cursor)! **:cursor-(--attack-cursor)!'
    );

const viewportStyle = (
    { box }: BattleMapFrame,
    map: BattleMapProps['map'],
    attackCursor: keyof typeof ATTACK_CURSOR | undefined
) => ({
    width: box.width,
    height: box.height,
    ...(attackCursor && { '--attack-cursor': ATTACK_CURSOR[attackCursor] }),
    ...(map.moveColor && { '--reach-stroke': map.moveColor }),
});

export function BattleMap({
    map,
    participants,
    view,
    actions,
    look = NO_LOOK,
    editing = NO_EDITING,
    phone = false,
}: BattleMapProps) {
    const { tiles, className, hideCameraControls } = look;

    const ui = modeUiOf(map);

    const { cols, rows } = map;

    const grid = gridOf(map);

    const { ref: outerRef, size: avail } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const { painting, drawing, svgRef, preview, onStrokeStart } =
        useMapPainting({ dims: { cols, rows }, grid, tools: editing, actions });

    const lockCells =
        view?.camera && !view.camera.isDM && ui?.playerWindow
            ? ui.playerWindow
            : null;

    const locked = lockCells !== null;

    const mapFrame = useBattleMapFrame(map, avail, phone, grid, {
        isDM: !!view?.camera?.isDM,
        lockCells,
    });

    const { win, cameraMode, cameraPans, scrolls, pxPerUnit, frame } = mapFrame;

    const { rotated } = mapFrame.renderedFit;

    const containerRef = useRef<HTMLDivElement>(null);

    const mode = view?.mode;

    const drawn = useMemo(
        () => drawnParticipants(participants, mode),
        [participants, mode]
    );

    const { camera, zoom, offset, zoomIn, zoomOut, canRecenter, userMoved } =
        useBattleMapCamera({
            mapFrame,
            drawing,
            modeTools: editing.mode ?? null,
            containerRef,
            view,
            participants,
            drawn,
            grid,
            phone,
            locked,
        });

    const { bind, wasDragged } = camera;

    const attackCursor =
        useMapHover(view?.hover, (h) => h.trajectory?.kind) ??
        view?.trajectory?.kind;

    useScrollToCurrent(
        outerRef,
        containerRef,
        view?.currentId ?? null,
        scrolls && !cameraMode && (view?.camera?.follow ?? true)
    );

    useMapReveal({
        outerRef,
        containerRef,
        participants: drawn,
        focusPoint: cameraPans ? camera.focusPoint : null,
        projection: { win, pxPerUnit, rotated, grid },
    });

    const layout = useStageLayout({
        map,
        view: mapFrame,
        camera: { zoom, offset },
        svgRef,
        viewportRef: cameraMode ? containerRef : outerRef,
        phone,
        tiles,
    });

    const minimapLayout = useMemo(() => ({ phone, rotated }), [phone, rotated]);

    const interaction = useMemo(
        () => ({ painting, preview, svgRef, onStrokeStart, wasDragged }),
        [painting, preview, svgRef, onStrokeStart, wasDragged]
    );

    const stageEditing = useStageEditing(editing);

    const hiddenCells = useHiddenCells(map, stageEditing);

    return (
        <div
            ref={outerRef}
            className={cn(
                'flex h-full w-full',
                'relative',
                outerClass(mapFrame, phone),
                className
            )}
        >
            <div
                ref={containerRef}
                data-fx-clip
                data-attack-cursor={attackCursor}
                className={viewportClass(
                    touchClass(mapFrame, zoom === 1 && !drawing),
                    attackCursor
                )}
                style={viewportStyle(mapFrame, map, attackCursor)}
                {...bind}
            >
                {!coversMap(map, stageEditing.fog, mode?.cells) && (
                    <MapBleed sourceRef={containerRef} rotated={rotated} />
                )}
                <MapTransformLayers
                    cameraMode={cameraMode}
                    fitAll={mapFrame.fitAll}
                    renderedFit={mapFrame.renderedFit}
                    offset={offset}
                    zoom={zoom}
                    detail={mapFrame.detail}
                >
                    <MapStage
                        map={map}
                        participants={participants}
                        view={view}
                        actions={actions}
                        editing={stageEditing}
                        layout={layout}
                        interaction={interaction}
                    />
                </MapTransformLayers>
                {ui?.MapOverlay && (
                    <ui.MapOverlay
                        view={view?.mode ?? null}
                        participants={participants}
                    />
                )}
                <WeatherLayer weather={map.weather} phone={phone} />
            </div>
            <InHudHost id="tools" inline={phone}>
                {frame && !hideCameraControls && !locked && (
                    <MapCameraControls
                        onZoomIn={zoomIn}
                        onZoomOut={zoomOut}
                        onRecenter={camera.recenter}
                        zoom={zoom}
                        canRecenter={canRecenter}
                        userMoved={userMoved}
                        phone={phone}
                    />
                )}
                {cameraMode && frame && !locked && (
                    <MapMinimap
                        map={map}
                        win={win}
                        participants={drawn}
                        viewport={minimapViewport(camera.camera, frame)}
                        onPick={camera.flyToMinimap}
                        hiddenCells={hiddenCells}
                        layout={minimapLayout}
                    />
                )}
            </InHudHost>
        </div>
    );
}
