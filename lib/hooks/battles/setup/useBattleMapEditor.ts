'use client';

import {
    type SetStateAction,
    useCallback,
    useMemo,
    useReducer,
    useState,
} from 'react';

import { NO_PLAYABLE_NOTICE } from './mapEditorNotices';
import { useMapBackground } from './useMapBackground';
import { useMapEdgeEditing } from './useMapEdgeEditing';
import { NO_MARGINS, useMapGridSizing } from './useMapGridSizing';
import { supportsGrid, useMapModes } from './useMapModes';

import {
    DEFAULT_BATTLE_MAP,
    DEFAULT_HAZARD_DAMAGE_TYPE,
    DEFAULT_HAZARD_DICE,
    DEFAULT_MAP_BACKGROUND,
} from '@/lib/constants/battle';
import type { MapBiome } from '@/lib/constants/map-biomes';
import {
    type MapLookTool,
    useLocalLookController,
    useMapLookTool,
} from '@/lib/hooks/battle/look';
import { useMapMotionTool } from '@/lib/hooks/battle/map-tools/useMapMotionTool';
import { useImageSize } from '@/lib/hooks/common';
import {
    gridOf,
    hasPlayableArea,
    hazardDamage,
    impliedCellPx,
    inferMargins,
    isEdgeTool,
    isPreviewSafeBackground,
    type Margins,
    MAX_SIDE,
    paintCells,
    type SetupTool,
    showsBackground,
    withPlainGrid,
} from '@/lib/utils/battle/grid';
import type { MapModeKey } from '@/lib/utils/battle/modes';
import { withClippedZones } from '@/lib/utils/battle/placement';
import type {
    BattleMapConfig,
    GridPoint,
    MapMotion,
} from '@/types/battle-grid';
import type { ArtMapPatch } from '@/types/battle-map';
import type { LogLine } from '@/types/text';

/** Hazard brush; empty dice means a hazard without damage */
export interface HazardBrush {
    label: string;
    dice: string;
    damageType: string;
}

const DEFAULT_BRUSH: HazardBrush = {
    label: '',
    dice: DEFAULT_HAZARD_DICE,
    damageType: DEFAULT_HAZARD_DAMAGE_TYPE,
};

export {
    DOOR_LIMIT_NOTICE,
    EDGE_LIMIT_NOTICE,
    EDGES_STRIPPED_NOTICE,
    NO_PLAYABLE_NOTICE,
} from './mapEditorNotices';

// zones follow their map: a resize clips them, another grid kind or background drops them; a caller that supplies new zones keeps them
function mapReducer(
    prev: BattleMapConfig,
    action: SetStateAction<BattleMapConfig>
): BattleMapConfig {
    const next = typeof action === 'function' ? action(prev) : action;

    if (!next.startZones || next.startZones !== prev.startZones) return next;

    if (
        prev.gridType !== next.gridType ||
        prev.background !== next.background
    ) {
        const { startZones: _zones, ...rest } = next;

        return rest;
    }

    return prev.cols === next.cols && prev.rows === next.rows
        ? next
        : withClippedZones(next);
}

export function useBattleMapEditor(
    initial: BattleMapConfig | null | undefined,
    {
        maxSide = { photo: MAX_SIDE, tile: MAX_SIDE },
    }: { maxSide?: { photo: number; tile: number } } = {}
) {
    const [enabled, setEnabledState] = useState(Boolean(initial));

    const [map, setMap] = useReducer(
        mapReducer,
        initial,
        (init) => init ?? { ...DEFAULT_BATTLE_MAP }
    );

    const [margins, setMarginsState] = useState<Margins>(() =>
        initial ? inferMargins(initial) : NO_MARGINS
    );

    const [tool, setToolState] = useState<SetupTool | null>(null);

    const [brush, setBrushState] = useState<HazardBrush>(DEFAULT_BRUSH);

    const setBrush = useCallback(
        (patch: Partial<HazardBrush>) =>
            setBrushState((b) => ({ ...b, ...patch })),
        []
    );

    const [doorLocked, setDoorLocked] = useState(false);

    const [notice, setNotice] = useState<LogLine | null>(null);

    const setEnabled = useCallback((value: boolean) => {
        setEnabledState(value);

        if (!value) setNotice(null);
    }, []);

    const imageSrc = isPreviewSafeBackground(map.background)
        ? map.background
        : DEFAULT_MAP_BACKGROUND;

    const image = useImageSize(
        enabled && showsBackground(map, true) ? imageSrc : null
    );

    const {
        setSize,
        setCellSize,
        applyCalibration,
        setGridOffset,
        setMargins,
    } = useMapGridSizing({
        map,
        setMap,
        margins,
        setMargins: setMarginsState,
        setNotice,
        image,
        maxSide,
    });

    const setOpacity = useCallback(
        (opacity: number) => setMap((m) => ({ ...m, opacity })),
        []
    );

    const {
        setBackground,
        replaceBackground,
        pendingKeep,
        keepCalibration,
        dropCalibration,
    } = useMapBackground({ map, setMap, image });

    const replaceMapFromImport = useCallback(
        (
            imported: Pick<
                BattleMapConfig,
                | 'cols'
                | 'rows'
                | 'background'
                | 'backgroundCols'
                | 'walls'
                | 'doors'
            >
        ) => {
            setMap((m) => ({
                ...m,
                ...imported,
                bars: [],
                gridType: 'square',
                backgroundRows: undefined,
                blocked: undefined,
                terrain: undefined,
                gridOffset: undefined,
                maze: null,
                weather: null,
                motion: null,
            }));
            setToolState(null);
            setMarginsState(NO_MARGINS);
            setNotice(null);
        },
        []
    );

    const startPlainGrid = useCallback(
        () => setMap((m) => withPlainGrid(m)),
        []
    );

    const replaceMap = useCallback((next: BattleMapConfig) => setMap(next), []);

    const applyArt = useCallback(
        (patch: ArtMapPatch) =>
            setMap((m) => ({
                ...m,
                ...patch,
                sightBlocked: patch.sightBlocked,
            })),
        []
    );

    const { setMode, setGridType, activeMode } = useMapModes({
        map,
        setMap,
        setTool: setToolState,
        setNotice,
    });

    const setStartZones = useCallback(
        (startZones: BattleMapConfig['startZones']) =>
            setMap(({ startZones: _zones, ...m }) =>
                startZones ? { ...m, startZones } : m
            ),
        []
    );

    const lookController = useLocalLookController({ map, setMap });

    const grid = useMemo(
        () => ({ cols: map.cols, rows: map.rows }),
        [map.cols, map.rows]
    );

    const lookBase = useMapLookTool({
        controller: activeMode ? null : lookController,
        grid,
    });

    const closeLook = lookBase?.setTool;

    const setTool = useCallback(
        (value: SetupTool | null) => {
            if (value) closeLook?.('none');

            setToolState(value);
            setNotice(null);
        },
        [closeLook]
    );

    const look = useMemo<MapLookTool | null>(
        () =>
            lookBase && {
                ...lookBase,
                setTool: (kind) => {
                    if (kind !== 'none') setToolState(null);

                    lookBase.setTool(kind);
                },
            },
        [lookBase]
    );

    const setBiome = useCallback(
        (biome: MapBiome | undefined) => setMap((m) => ({ ...m, biome })),
        []
    );

    const setMotion = useCallback(
        (motion: MapMotion | null) => setMap((m) => ({ ...m, motion })),
        []
    );

    const motionMutation = useMemo(
        () => ({
            mutate: ({ motion }: { motion: MapMotion | null }) =>
                setMotion(motion),
            isPending: false,
        }),
        [setMotion]
    );

    const motionTool = useMapMotionTool({
        isDM: true,
        current: map.motion ?? null,
        mutation: motionMutation,
    });

    const onStroke = useCallback(
        (cells: GridPoint[]) => {
            if (!tool || isEdgeTool(tool) || cells.length === 0) return;

            const hazard =
                tool === 'hazard'
                    ? {
                          label: brush.label.trim(),
                          damage: hazardDamage(brush.dice, brush.damageType),
                      }
                    : undefined;

            const next = paintCells(map, cells, tool, hazard);

            if (!hasPlayableArea(next)) return setNotice(NO_PLAYABLE_NOTICE);

            setNotice(null);
            setMap(next);
        },
        [tool, map, brush]
    );

    const edgeEditing = useMapEdgeEditing({
        map,
        setMap,
        setNotice,
        tool,
        modeActive: !!activeMode,
        doorLocked,
    });

    return {
        edgeEditing,
        state: {
            enabled,
            map,
            mode: activeMode,
            grid: gridOf(map),
            modeSupported: (key: MapModeKey) => supportsGrid(key, gridOf(map)),
            margins,
            tool,
            doorLocked,
            notice,
            value: enabled ? map : null,
            cellPx: image ? impliedCellPx(map, image, gridOf(map)) : null,
            image,
            imageSrc,
            pendingKeep,
        },
        brush,
        motionTool,
        look,
        actions: {
            setEnabled,
            setSize,
            setCellSize,
            setGridOffset,
            applyCalibration,
            keepCalibration,
            dropCalibration,
            setOpacity,
            setMargins,
            setTool,
            setDoorLocked,
            setBackground,
            replaceBackground,
            replaceMapFromImport,
            applyArt,
            startPlainGrid,
            replaceMap,
            setBrush,
            setMode,
            setGridType,
            setBiome,
            setStartZones,
            onStroke,
        },
    };
}

export type BattleMapEditor = ReturnType<typeof useBattleMapEditor>;
