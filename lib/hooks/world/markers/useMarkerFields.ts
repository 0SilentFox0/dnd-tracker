'use client';

import { useRef, useState } from 'react';

import { useRemoveMarker } from './useRemoveMarker';

import { DEFAULT_ZONE_COLOR } from '@/lib/constants/campaign/world';
import { useDebouncedCommit } from '@/lib/hooks/common';
import { useCommitOnUnmount } from '@/lib/hooks/world/interface/useCommitOnUnmount';
import { useKeptState } from '@/lib/hooks/world/interface/useKeptState';
import { useCommittedName } from '@/lib/hooks/world/useCommittedName';
import type { useWorldEditor } from '@/lib/hooks/world/useWorldEditor';
import type {
    UpdateWorldMarkerData,
    WorldMarker,
    ZoneLabelMode,
} from '@/types/campaign/world';

export type MarkerTextField = 'name' | 'note' | 'description';

interface Options {
    /** the text fields this copy shows: only those are kept and committed by it */
    shows?: readonly MarkerTextField[];
    marker: WorldMarker;
    editor: ReturnType<typeof useWorldEditor>;
    select(id: string | null): void;
}

export function useMarkerFields({
    marker,
    editor,
    select,
    shows = [],
}: Options) {
    const keyOf = (field: MarkerTextField) =>
        shows.includes(field) ? `marker:${marker.id}:${field}` : null;

    const [note, setNote] = useKeptState(keyOf('note'), marker.dmNote ?? '');

    const [color, setColor] = useState<string | null>(marker.color);

    const savedNote = useRef(marker.dmNote ?? '');

    const [description, setDescription] = useKeptState(
        keyOf('description'),
        marker.description ?? ''
    );

    const savedDescription = useRef(marker.description ?? '');

    const save = (data: UpdateWorldMarkerData) =>
        editor.marker.update.mutateOk({ id: marker.id, data });

    const { name, setName, commitName } = useCommittedName(
        marker.name,
        (next) => save({ name: next }),
        keyOf('name')
    );

    const colorCommit = useDebouncedCommit((value: string | null) =>
        save({ color: value })
    );

    const [fillOpacity, setFillOpacity] = useState<number | null>(
        marker.fillOpacity
    );

    const fillOpacityCommit = useDebouncedCommit((value: number | null) =>
        save({ fillOpacity: value })
    );

    const changeFillOpacity = (value: number | null) => {
        setFillOpacity(value);
        fillOpacityCommit.schedule(value);
    };

    // a refused save is forgotten, so the next blur sends the text again
    const commitText = async (
        text: string,
        saved: { current: string },
        toData: (value: string | null) => UpdateWorldMarkerData
    ) => {
        const next = text.trim();

        const before = saved.current;

        // an untouched text keeps the spaces it was stored with
        if (text === before || next === before) return;

        saved.current = next;

        if (!(await save(toData(next || null))) && saved.current === next)
            saved.current = before;
    };

    const commitNote = () =>
        void commitText(note, savedNote, (dmNote) => ({ dmNote }));

    const commitDescription = () =>
        void commitText(description, savedDescription, (value) => ({
            description: value,
        }));

    // an untouched text is skipped by `commitText` itself
    useCommitOnUnmount(() => {
        if (shows.includes('note')) commitNote();

        if (shows.includes('description')) commitDescription();
    });

    const pickColor = (c: string | null) => {
        setColor(c);
        colorCommit.schedule(c);
    };

    const setLayer = (layerId: string) =>
        save({ layerId: layerId || null });

    const remove = useRemoveMarker({ marker, editor, select });

    return {
        name,
        setName,
        commitName,
        note,
        setNote,
        commitNote,
        description,
        setDescription,
        commitDescription,
        color,
        colorValue: color ?? DEFAULT_ZONE_COLOR,
        isCustomColor:
            !!color && color.toLowerCase() !== DEFAULT_ZONE_COLOR,
        pickColor,
        resetColor: () => pickColor(null),
        labelMode: marker.labelMode,
        setLabelMode: (labelMode: ZoneLabelMode | null) => save({ labelMode }),
        fillOpacity,
        changeFillOpacity,
        save,
        setLayer,
        remove,
    };
}
