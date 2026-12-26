'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
    dropUnknownStamps,
    unknownStampsNotice,
} from './map-art-editor/scene-helpers';
import type { MapInput } from './map-art-editor/types';
import { useArtHistory } from './map-art-editor/useArtHistory';
import { useArtLights } from './map-art-editor/useArtLights';
import { useArtStamps } from './map-art-editor/useArtStamps';
import { useArtTools } from './map-art-editor/useArtTools';

import { clipScene } from '@/lib/utils/battle/map-art';
import type { MapArtScene } from '@/types/battle-map';
import type { LogLine } from '@/types/text';

export type { ArtTool, EditorStamps } from './map-art-editor/types';
export { STAMP_SCALE } from './map-art-editor/useArtStamps';

export const isStampTool = (
    tool: string | null
): tool is 'stamp' | 'stamp-select' =>
    tool === 'stamp' || tool === 'stamp-select';

export function useMapArtEditor({
    initial,
    map,
}: {
    initial: MapArtScene | null;
    map: MapInput;
}) {
    const [cleanedInitial] = useState(() =>
        initial ? dropUnknownStamps(initial) : null
    );

    const [lastNotice, setLastNotice] = useState<LogLine | null>(() =>
        cleanedInitial?.dropped
            ? unknownStampsNotice(cleanedInitial.dropped)
            : null
    );

    const mapRef = useRef(map);

    useEffect(() => {
        mapRef.current = map;
    }, [map]);

    const history = useArtHistory({
        initialPresent: cleanedInitial?.scene ?? null,
        initialSaved: initial,
        mapRef,
        setNotice: setLastNotice,
    });

    const { raw, rawRef, commit } = history;

    const core = { commit, rawRef, mapRef, setNotice: setLastNotice };

    const { cols, rows, gridType } = map;

    const scene = useMemo(
        () => (raw ? clipScene(raw, { cols, rows, gridType }) : null),
        [raw, cols, rows, gridType]
    );

    const lights = useArtLights(core);

    const tools = useArtTools({
        ...core,
        raw,
        selectLight: lights.select,
    });

    const stamps = useArtStamps(core);

    const setAmbient = useCallback(
        (patch: Partial<MapArtScene['ambient']>) => {
            const base = rawRef.current;

            // every tick of a slider drag arrives here: one undo step for them all
            const key = 'darkness' in patch ? 'ambient:darkness' : null;

            if (base)
                commit(
                    { ...base, ambient: { ...base.ambient, ...patch } },
                    key
                );
        },
        [commit, rawRef]
    );

    return {
        active: raw !== null,
        scene,
        revision: history.revision,
        start: history.start,
        reset: history.reset,
        ...tools,
        lights,
        stamps,
        setAmbient,
        replaceScene: commit,
        undo: history.undo,
        redo: history.redo,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        isDirty: history.isDirty,
        markSaved: history.markSaved,
        notice: lastNotice,
        clearNotice: () => setLastNotice(null),
    };
}
