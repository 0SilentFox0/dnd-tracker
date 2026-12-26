'use client';

import { useState } from 'react';

import type { WorldEditorCtx } from '@/lib/hooks/world/types';

export const NEW_POINT = '__new__';

type Ctx = Pick<WorldEditorCtx, 'detail' | 'maps' | 'editor'>;

/** Where a new map attaches once the campaign already has a root: an existing free marker or a fresh point at the map centre. */
export function useNewMapAttach(ctx: Ctx, enabled: boolean) {
    const { detail, maps, editor } = ctx;

    const hasRoot = maps.some((m) => !m.parentMarkerId);

    const needed = enabled && hasRoot && !!detail;

    const [choice, setChoice] = useState(NEW_POINT);

    const taken = new Set(maps.map((m) => m.parentMarkerId));

    const freeMarkers = (detail?.markers ?? []).filter(
        (m) => !m.childMapId && !taken.has(m.id)
    );

    const options = [
        { value: NEW_POINT, label: '' },
        ...freeMarkers.map((m) => ({ value: m.id, label: m.name })),
    ];

    const valid = freeMarkers.some((m) => m.id === choice);

    const target = valid ? choice : NEW_POINT;

    /** Returns the marker id to attach to; `created` tells the caller it must release it if the map never appears. */
    const resolve = async (name: string) => {
        if (!needed || !detail) return { markerId: undefined, created: false };

        if (target !== NEW_POINT) return { markerId: target, created: false };

        const marker = await editor.marker.create.mutateAsync({
            mapId: detail.map.id,
            kind: 'point',
            x: 0.5,
            y: 0.5,
            name,
        });

        return { markerId: marker.id, created: true };
    };

    // best effort: a leftover point is harmless and removable by the DM
    const release = (markerId: string) =>
        editor.marker.remove.mutateAsync(markerId).catch(() => undefined);

    return {
        needed,
        options,
        hasFree: freeMarkers.length > 0,
        value: target,
        setValue: setChoice,
        resolve,
        release,
    };
}
