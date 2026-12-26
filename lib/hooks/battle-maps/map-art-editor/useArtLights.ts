'use client';

import { useCallback, useState } from 'react';

import type { EditorCore, Point } from './types';

import type { MapArtLight } from '@/types/maps/battle-map';

export function useArtLights({
    commit,
    rawRef,
}: Pick<EditorCore, 'commit' | 'rawRef'>) {
    const [selectedId, select] = useState<string | null>(null);

    const updateLights = useCallback(
        (
            fn: (lights: MapArtLight[]) => MapArtLight[],
            coalesceKey?: string
        ) => {
            const base = rawRef.current;

            if (base) commit({ ...base, lights: fn(base.lights) }, coalesceKey);
        },
        [commit, rawRef]
    );

    return {
        selectedId,
        select,
        move: (id: string, at: Point) =>
            updateLights(
                (all) =>
                    all.map((l) =>
                        l.id === id ? { ...l, x: at.x, y: at.y } : l
                    ),
                `move:${id}`
            ),
        update: (id: string, patch: Partial<Omit<MapArtLight, 'id'>>) =>
            updateLights(
                (all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)),
                // a colour is one click; radius and intensity come from slider drags
                'color' in patch
                    ? undefined
                    : `light:${id}:${Object.keys(patch).join()}`
            ),
        remove: (id: string) => {
            updateLights((all) => all.filter((l) => l.id !== id));
            select((cur) => (cur === id ? null : cur));
        },
    };
}
