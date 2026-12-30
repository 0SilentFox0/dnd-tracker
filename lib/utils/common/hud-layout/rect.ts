import { audienceOf } from './copies';
import type { HudBlocksOf, HudBlockSpec, HudPlace, HudRegistry } from './types';
import { HUD_COLS, HUD_ROWS, HUD_ZONES } from './zones';

import { clamp } from '@/lib/utils/common/clamp';

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** In cells; a centred block with an odd size sits on half cells */
export function zoneRect({ z, w, h }: HudPlace): Rect {
    const { x, y, ax, ay } = HUD_ZONES[z];

    const width = Math.min(w, HUD_COLS);

    const height = Math.min(h, HUD_ROWS);

    return {
        x: clamp(x - ax * width, 0, HUD_COLS - width),
        y: clamp(y - ay * height, 0, HUD_ROWS - height),
        w: width,
        h: height,
    };
}

export const rectsOverlap = (a: Rect, b: Rect) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

type Audience = HudBlockSpec['audience'];

const meet = (a: Audience, b: Audience) =>
    a === 'all' || b === 'all' || a === b;

export const sharesScreen = <Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<string>,
    a: string,
    b: string
) =>
    meet(
        audienceOf(registry, blocks, a),
        audienceOf(registry, blocks, b)
    );

/** Saved blocks sharing a screen with `id` that the place would cover */
export function blockersOf<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    place: HudPlace
): Id[] {
    const rect = zoneRect(place);

    const own = place.see ?? registry.blocks[id].audience;

    return registry.priority.filter((other) => {
        const at = blocks[other];

        return (
            other !== id &&
            !!at &&
            meet(own, audienceOf(registry, blocks, other)) &&
            rectsOverlap(rect, zoneRect(at))
        );
    });
}

export function overlapsOf<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>
): [Id, Id][] {
    const { priority } = registry;

    return priority.flatMap((id, i) => {
        const place = blocks[id];

        if (!place) return [];

        return blockersOf(registry, blocks, id, place)
            .filter((other) => priority.indexOf(other) > i)
            .map((other): [Id, Id] => [id, other]);
    });
}
