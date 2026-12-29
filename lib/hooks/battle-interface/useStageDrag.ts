'use client';

import { type RefObject, useState } from 'react';

import type { LayoutEditorOf } from './useLayoutEditor';

import {
    type HudDropSpot,
    type HudKey,
    spotAt,
} from '@/lib/utils/common/hud-layout';

type Point = { x: number; y: number };

/** A block following the pointer over the stage; the drop counts only near a footprint */
export function useStageDrag<Id extends string>(
    editor: LayoutEditorOf<Id>,
    stage: RefObject<HTMLElement | null>,
    scale: number
) {
    const [drag, setDrag] = useState<{
        id: HudKey<Id>;
        /** worked out once: the blocks do not change while one is dragged */
        spots: HudDropSpot<HudKey<Id>>[];
        /** screen px the pointer went */
        delta: Point;
        spot: HudDropSpot<HudKey<Id>> | null;
    } | null>(null);

    const { view, draft, say } = editor;

    const spotsOf = (id: HudKey<Id>) =>
        drag?.id === id ? drag.spots : editor.spots(id);

    const locate = (
        id: HudKey<Id>,
        spots: HudDropSpot<HudKey<Id>>[],
        pointer: Point
    ) => {
        const box = stage.current?.getBoundingClientRect();

        if (!box) return null;

        const spot = spotAt(
            spots,
            {
                x: (pointer.x - box.left) / scale,
                y: (pointer.y - box.top) / scale,
            },
            view.box
        );

        const refusal = draft.blocks[id]?.lock
            ? ({ reason: 'locked', name: id } as const)
            : spot
              ? (spot.refusal ?? null)
              : ({ reason: 'zone', name: id } as const);

        return { spot, refusal };
    };

    return {
        drag,
        move(id: HudKey<Id>, pointer: Point, delta: Point) {
            const spots = spotsOf(id);

            const found = locate(id, spots, pointer);

            if (!found) return;

            say(found.refusal, pointer);
            editor.setDragging(true);

            // a locked block does not come off its place
            if (draft.blocks[id]?.lock) return;

            setDrag({
                id,
                spots,
                delta: { x: delta.x / scale, y: delta.y / scale },
                spot: found.refusal ? null : found.spot,
            });
        },
        drop(id: HudKey<Id>, pointer: Point) {
            const found = locate(id, spotsOf(id), pointer);

            setDrag(null);
            editor.setDragging(false);

            if (!found) return;

            if (found.refusal) say(found.refusal, pointer);
            else if (found.spot && !found.spot.stay)
                editor.edit.move(found.spot.zone, pointer, id);
        },
        cancel() {
            setDrag(null);
            editor.setDragging(false);
            say(null, 'block');
        },
    };
}
