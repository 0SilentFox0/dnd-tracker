'use client';

import { useEffect, useRef, useState } from 'react';

import { useBattleMaps } from '@/lib/hooks/battle-maps';
import {
    createStorageValue,
    useStorageValue,
} from '@/lib/hooks/common/storage-value';

export type Backdrop = { kind: 'standard' } | { kind: 'map'; id: string };

const STANDARD_URL = '/bg/vey-strait-2k.webp';

const STANDARD: Backdrop = { kind: 'standard' };

const NONE: Record<string, Backdrop> = {};

const isBackdrop = (value: unknown): value is Backdrop => {
    const choice = value as { kind?: unknown; id?: unknown } | null;

    return (
        choice?.kind === 'standard' ||
        (choice?.kind === 'map' && typeof choice.id === 'string')
    );
};

/** campaignId → the picture this browser lays the editor stage over */
const store = createStorageValue<Record<string, Backdrop>>(
    'interface-editor-backdrop',
    NONE,
    {
        parse: (raw) =>
            raw
                ? Object.fromEntries(
                      Object.entries(
                          JSON.parse(raw) as Record<string, unknown>
                      ).filter((entry): entry is [string, Backdrop] =>
                          isBackdrop(entry[1])
                      )
                  )
                : NONE,
        serialize: (value) => JSON.stringify(value),
    }
);

/** The stage background; nothing of it goes to the server */
export function useStageBackdrop(campaignId: string) {
    const stored = useStorageValue(store, NONE)[campaignId] ?? STANDARD;

    const { data } = useBattleMaps(campaignId);

    const maps = (data ?? []).flatMap(({ id, name, thumbnailUrl, thumb }) => {
        const url = thumbnailUrl ?? thumb;

        return url ? [{ id, name, url }] : [];
    });

    const [file, setFile] = useState<string | null>(null);

    const objectUrl = useRef<string | null>(null);

    const hold = (url: string | null) => {
        if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);

        objectUrl.current = url;
        setFile(url);
    };

    useEffect(
        () => () => {
            if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
        },
        []
    );

    const map =
        stored.kind === 'map' ? maps.find((m) => m.id === stored.id) : null;

    const gone = stored.kind === 'map' && !!data && !map;

    const choice: Backdrop | { kind: 'file' } = file
        ? { kind: 'file' }
        : gone
          ? STANDARD
          : stored;

    return {
        url: file ?? map?.url ?? STANDARD_URL,
        standardUrl: STANDARD_URL,
        choice,
        maps,
        pick(next: Backdrop) {
            hold(null);
            store.set({ ...store.get(), [campaignId]: next });
        },
        pickFile(picked: File) {
            if (picked.type.startsWith('image/'))
                hold(URL.createObjectURL(picked));
        },
    };
}
