'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    dropUnknownStamps,
    unknownStampsNotice,
} from './scene-helpers';
import type { MapInput } from './types';

import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import { sceneFromMap } from '@/lib/utils/battle/map-art';
import type { MapArtRecord, MapArtScene } from '@/types/maps/battle-map';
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

    /** `revision` is the one the saved scene was taken at: strokes made since stay, as unsaved ones. */
    const markSaved = useCallback(
        (saved: MapArtScene | null, revision: number) => {
            update((d) =>
                d.revision === revision
                    ? { ...d, present: saved, saved, coalesceKey: null }
                    : { ...d, saved }
            );
        },
        [update]
    );

    const step = useCallback(
        (take: typeof undoHistory) => {
            const { present } = docRef.current;

            const next = present && take(present);

            if (next)
                update((cur) => ({
                    ...cur,
                    present: next,
                    revision: cur.revision + 1,
                    coalesceKey: null,
                }));
        },
        [update]
    );

    const undo = useCallback(() => step(undoHistory), [step, undoHistory]);

    const redo = useCallback(() => step(redoHistory), [step, redoHistory]);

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
