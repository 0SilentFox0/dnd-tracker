'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    dropUnknownStamps,
    unknownStampsNotice,
} from './scene-helpers';
import type { MapInput } from './types';

import { useUndoStack } from '@/lib/hooks/common/useUndoStack';
import { sceneFromMap } from '@/lib/utils/battle/map-art';
import type { MapArtRecord, MapArtScene } from '@/types/battle-map';
import type { LogLine } from '@/types/text';

interface Doc {
    present: MapArtScene | null;
    saved: MapArtScene | null;
    revision: number;
    coalesceKey: string | null;
}

const HISTORY_LIMIT = 50;

export function useArtHistory({
    initialPresent,
    initialSaved,
    mapRef,
    setNotice,
}: {
    initialPresent: MapArtScene | null;
    initialSaved: MapArtScene | null;
    mapRef: { readonly current: MapInput };
    setNotice(notice: LogLine): void;
}) {
    const [doc, setDocState] = useState<Doc>(() => ({
        present: initialPresent,
        saved: initialSaved,
        revision: 0,
        coalesceKey: null,
    }));

    const docRef = useRef(doc);

    const stack = useUndoStack<MapArtScene>({ limit: HISTORY_LIMIT });

    const {
        push: pushHistory,
        dropRedo,
        clear: clearHistory,
        undo: undoHistory,
        redo: redoHistory,
    } = stack;

    const update = useCallback((fn: (d: Doc) => Doc) => {
        const next = fn(docRef.current);

        if (next === docRef.current) return;

        docRef.current = next;
        setDocState(next);
    }, []);

    const raw = doc.present;

    const rawRef = useRef(raw);

    useEffect(() => {
        rawRef.current = raw;
    }, [raw]);

    const commit = useCallback(
        (next: MapArtScene, coalesceKey: string | null = null) => {
            update((d) => {
                if (d.present === next) return d;

                const merge = coalesceKey !== null && d.coalesceKey === coalesceKey;

                if (d.present && !merge) pushHistory(d.present);
                else dropRedo();

                return {
                    ...d,
                    present: next,
                    revision: d.revision + 1,
                    coalesceKey,
                };
            });
        },
        [update, pushHistory, dropRedo]
    );

    const replace = useCallback(
        (present: MapArtScene | null, saved: MapArtScene | null) => {
            clearHistory();
            update((d) => ({
                present,
                saved,
                revision: d.revision + 1,
                coalesceKey: null,
            }));
        },
        [update, clearHistory]
    );

    const start = useCallback(() => {
        const next = sceneFromMap(mapRef.current);

        replace(next, next);
    }, [mapRef, replace]);

    const reset = useCallback(
        (record: MapArtRecord) => {
            const { scene: cleaned, dropped } = record.scene
                ? dropUnknownStamps(record.scene)
                : { scene: null, dropped: 0 };

            if (dropped) setNotice(unknownStampsNotice(dropped));

            replace(cleaned, record.scene);
        },
        [replace, setNotice]
    );

    const markSaved = useCallback(
        (saved: MapArtScene) => {
            update((d) => ({ ...d, present: saved, saved, coalesceKey: null }));
        },
        [update]
    );

    const undo = useCallback(() => {
        const d = docRef.current;

        if (!d.present) return;

        const prev = undoHistory(d.present);

        if (prev)
            update((cur) => ({
                ...cur,
                present: prev,
                revision: cur.revision + 1,
                coalesceKey: null,
            }));
    }, [update, undoHistory]);

    const redo = useCallback(() => {
        const d = docRef.current;

        if (!d.present) return;

        const next = redoHistory(d.present);

        if (next)
            update((cur) => ({
                ...cur,
                present: next,
                revision: cur.revision + 1,
                coalesceKey: null,
            }));
    }, [update, redoHistory]);

    return {
        raw,
        rawRef,
        revision: doc.revision,
        isDirty: raw !== doc.saved,
        canUndo: stack.canUndo,
        canRedo: stack.canRedo,
        commit,
        start,
        reset,
        markSaved,
        undo,
        redo,
    };
}
