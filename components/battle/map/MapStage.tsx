'use client';

import { memo, useMemo, useState } from 'react';

import { LightingCanvas } from './art/LightingCanvas';
import { DoorMenu } from './edges/DoorMenu';
import { FogWindowContext } from './fog/fog-window-context';
import { MapFogLayer } from './fog/MapFogLayer';
import { HazardFxCanvas } from './hazard-fx/HazardFxCanvas';
import { MapTokensLayer } from './layers/MapTokensLayer';
import { StageBackdrop } from './stage/StageBackdrop';
import { StageLabels } from './stage/StageLabels';
import { StageSvg } from './stage/StageSvg';
import { seenCellsOf, useSeenMap } from './stage/useSeenMap';
import { useStageArt } from './stage/useStageArt';
import { useCellActions, useGridScene } from './stage/useStageGrid';
import { MapEffectsLayer } from './tiles/MapEffectsLayer';
import { useMapStageTokens } from './tokens/useMapStageTokens';
import type { MapStageProps } from './map-stage-types';

import { useStageLight } from '@/lib/hooks/battle';
import {
    gridMetrics,
    gridOf,
    mapPixelSize,
    unitOf,
} from '@/lib/utils/battle/grid';
import { drawnParticipants } from '@/lib/utils/battle/view';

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
    const {
        win,
        size,
        pxPerUnit,
        detail,
        rotated,
        phone,
        tiles,
        window: gridWindow,
    } = layout;

    const { painting, svgRef, wasDragged } = interaction;

    const {
        mode: modeTools,
        look,
        edges,
        doors: doorsTool,
        dmView = false,
        fog,
        fogActive,
        showDefaultBackground = true,
        art,
    } = editing;

    const menuDoor = doorsTool?.menu ? map.doors?.[doorsTool.menu] : undefined;

    const [fxLive, setFxLive] = useState(false);

    const stageArt = useStageArt(map, art);

    const seenMap = useSeenMap(map, editing);

    const drawn = useMemo(
        () => drawnParticipants(participants, view?.mode),
        [participants, view?.mode]
    );

    const { emitters, lightMap } = useStageLight({
        map: seenMap,
        art,
        participants: drawn,
        cellFeet: view?.cellFeet,
    });

    const grid = gridOf(map);

    const { colStep, rowStep } = gridMetrics(grid);

    const cellPx = unitOf(pxPerUnit);

    const gridScene = useGridScene({ view, layout, editing, emitters });

    const { placed, onTokenClick, onTokenHover, movingId } = useMapStageTokens({
        map,
        participants: drawn,
        view,
        actions,
        size,
        pxPerUnit: pxPerUnit * detail,
        wasDragged,
    });

    const cellActions = useCellActions({
        actions,
        fogActive,
        grid,
        tokens: { placed, movingId },
        wasDragged,
        svgRef,
    });

    const tokensState = {
        detail,
        rotated,
        painting,
        passAll: !!(
            painting ||
            edges ||
            look ||
            modeTools?.toolActive ||
            fogActive
        ),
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
            <StageBackdrop
                map={map}
                art={stageArt}
                layout={layout}
                cellPx={cellPx}
                showDefault={showDefaultBackground}
            />
            <HazardFxCanvas
                map={seenMap}
                isDM={dmView}
                phone={phone}
                onLive={setFxLive}
            />
            <StageSvg
                map={seenMap}
                view={view}
                editing={editing}
                layout={layout}
                interaction={interaction}
                scene={{
                    grid: gridScene,
                    cellActions,
                    placed,
                    art: stageArt,
                    hazardFx: fxLive,
                }}
            />
            <StageLabels
                map={map}
                layout={layout}
                seen={[seenCellsOf(editing), view?.mode?.cells]}
                tagsRound={fxLive && dmView ? (view?.round ?? null) : null}
            />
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
                    layout={layout}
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
                    seen={[seenCellsOf(editing), view?.mode?.cells]}
                />
            )}
        </div>
    );
}

export const MapStage = memo(MapStageImpl);
