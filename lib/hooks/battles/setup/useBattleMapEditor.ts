'use client';

import {
    type SetStateAction,
    useCallback,
    useReducer,
    useState,
} from 'react';

import { type HazardBrush, useCellStroke } from './useCellStroke';
import { useEditorLook } from './useEditorLook';
import { useEditorMotion } from './useEditorMotion';
import { useMapBackground } from './useMapBackground';
import { useMapEdgeEditing } from './useMapEdgeEditing';
import { NO_MARGINS, useMapGridSizing } from './useMapGridSizing';
import { supportsGrid, useMapModes } from './useMapModes';
import { useMapWriters } from './useMapWriters';

import {
    DEFAULT_BATTLE_MAP,
    DEFAULT_HAZARD_DAMAGE_TYPE,
    DEFAULT_HAZARD_DICE,
    DEFAULT_MAP_BACKGROUND,
} from '@/lib/constants/battle';
import { useImageSize } from '@/lib/hooks/common';
import {
    gridOf,
    impliedCellPx,
    inferMargins,
    isPreviewSafeBackground,
    type Margins,
    MAX_SIDE,
    type SetupTool,
    showsBackground,
} from '@/lib/utils/battle/grid';
import { withoutBaked } from '@/lib/utils/battle/map-art/baked-flags';
import type { MapModeKey } from '@/lib/utils/battle/modes';
import { withClippedZones } from '@/lib/utils/battle/placement';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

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

type ImportedMap = Pick<
    BattleMapConfig,
    'cols' | 'rows' | 'background' | 'backgroundCols' | 'walls' | 'doors'
>;

interface EditorOptions {
    maxSide?: { photo: number; tile: number };
    /** The baked picture of the map, known even when the map is no longer marked as baked. */
    bakedUrl?: string | null;
}

export function useBattleMapEditor(
    initial: BattleMapConfig | null | undefined,
    {
        maxSide = { photo: MAX_SIDE, tile: MAX_SIDE },
        bakedUrl,
    }: EditorOptions = {}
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
        bakedUrl,
    });

    const {
        setBackground,
        replaceBackground,
        pendingKeep,
        keepCalibration,
        dropCalibration,
    } = useMapBackground({ map, setMap, image });

    const replaceMapFromImport = useCallback(
        (imported: ImportedMap) => {
            setMap((m) => ({
                ...withoutBaked(m),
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

    const { setMotion, ...writers } = useMapWriters(setMap);

    const { setMode, setGridType, activeMode } = useMapModes({
        map,
        setMap,
        setTool: setToolState,
        setNotice,
    });

    const { look, setTool } = useEditorLook({
        map,
        setMap,
        modeActive: !!activeMode,
        setToolState,
        setNotice,
    });

    const motionTool = useEditorMotion(map.motion ?? null, setMotion);

    const onStroke = useCellStroke({ map, setMap, tool, brush, setNotice });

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
            ...writers,
            setEnabled,
            setSize,
            setCellSize,
            setGridOffset,
            applyCalibration,
            keepCalibration,
            dropCalibration,
            setMargins,
            setTool,
            setDoorLocked,
            setBackground,
            replaceBackground,
            replaceMapFromImport,
            setBrush,
            setMode,
            setGridType,
            onStroke,
        },
    };
}

export type BattleMapEditor = ReturnType<typeof useBattleMapEditor>;
