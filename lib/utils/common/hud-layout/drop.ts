import { planMove } from './edit';
import { type Rect, zoneRect } from './rect';
import { type HudRefusal, moveRefusal } from './refusal';
import { resolveHud } from './resolve';
import type {
    HudBlocksOf,
    HudPlace,
    HudRegistry,
    HudSize,
    HudViewer,
    HudZone,
} from './types';
import { HUD_COLS, HUD_PADDING_PX, HUD_ROWS } from './zones';

/** How far from a footprint a drop still counts */
const REACH_CELLS = 2;

export interface HudDropSpot<Id extends string> {
    zone: HudZone;
    /** screen px the block would take */
    rect: Rect;
    swap?: { id: Id; rect: Rect };
    refusal?: HudRefusal<Id>;
    /** where the block stands now */
    stay?: true;
}

const cellPx = (box: HudSize): HudSize => ({
    w: (box.w - 2 * HUD_PADDING_PX) / HUD_COLS,
    h: (box.h - 2 * HUD_PADDING_PX) / HUD_ROWS,
});

function footprint(place: HudPlace, box: HudSize): Rect {
    const cell = cellPx(box);

    const { x, y, w, h } = zoneRect(place);

    return {
        x: HUD_PADDING_PX + x * cell.w,
        y: HUD_PADDING_PX + y * cell.h,
        w: w * cell.w,
        h: h * cell.h,
    };
}

/** Every zone the block may stand in, with what standing there would look like */
export function dropSpots<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    viewer: HudViewer,
    box: HudSize
): HudDropSpot<Id>[] {
    const place = blocks[id];

    if (!place) return [];

    const shown = resolveHud(registry, blocks, viewer, box)?.placed[id];

    const { w, h } = shown?.cells ?? place;

    const stay: HudDropSpot<Id> = {
        zone: place.z,
        rect: shown?.px ?? footprint(place, box),
        stay: true,
    };

    const others = registry.blocks[id].zones
        .filter((zone) => zone !== place.z)
        .map((zone): HudDropSpot<Id> => {
            const rect = footprint({ z: zone, w, h }, box);

            const plan = planMove(registry, blocks, id, zone);

            if (!plan) {
                const refusal = moveRefusal(registry, blocks, id, zone);

                return { zone, rect, ...(refusal && { refusal }) };
            }

            const after = resolveHud(registry, plan.blocks, viewer, box);

            const mine = after?.placed[id];

            if (!mine)
                return {
                    zone,
                    rect,
                    refusal: { reason: 'noFit', name: id },
                };

            const theirs = plan.swap && after.placed[plan.swap];

            return {
                zone,
                rect: mine.px,
                ...(plan.swap &&
                    theirs && { swap: { id: plan.swap, rect: theirs.px } }),
            };
        });

    return [stay, ...others];
}

const centre = ({ x, y, w, h }: Rect) => ({ x: x + w / 2, y: y + h / 2 });

/** The spot under the pointer or within reach of it; inside a footprint an allowed one wins */
export function spotAt<Id extends string>(
    spots: readonly HudDropSpot<Id>[],
    point: { x: number; y: number },
    box: HudSize
): HudDropSpot<Id> | null {
    const cell = cellPx(box);

    const ranked = spots.map((spot) => {
        const { x, y, w, h } = spot.rect;

        const off = Math.hypot(
            Math.max(x - point.x, 0, point.x - x - w) / cell.w,
            Math.max(y - point.y, 0, point.y - y - h) / cell.h
        );

        const at = centre(spot.rect);

        return {
            spot,
            off,
            refused: off === 0 && spot.refusal ? 1 : 0,
            far: Math.hypot(at.x - point.x, at.y - point.y),
        };
    });

    ranked.sort(
        (a, b) => a.off - b.off || a.refused - b.refused || a.far - b.far
    );

    const best = ranked[0];

    return best && best.off <= REACH_CELLS ? best.spot : null;
}

export type HudDirection = 'left' | 'right' | 'up' | 'down';

const AXES = {
    left: ['x', 'y', -1],
    right: ['x', 'y', 1],
    up: ['y', 'x', -1],
    down: ['y', 'x', 1],
} as const;

/** The nearest spot that way, allowed ones first; straight ahead beats aside */
export function spotTowards<Id extends string>(
    spots: readonly HudDropSpot<Id>[],
    direction: HudDirection
): HudDropSpot<Id> | null {
    const stay = spots.find((spot) => spot.stay);

    if (!stay) return null;

    const [along, aside, sign] = AXES[direction];

    const from = centre(stay.rect);

    const ahead = spots.flatMap((spot) => {
        const at = centre(spot.rect);

        const forward = (at[along] - from[along]) * sign;

        return spot.stay || forward < 1
            ? []
            : [
                  {
                      spot,
                      cost: forward + 2 * Math.abs(at[aside] - from[aside]),
                  },
              ];
    });

    ahead.sort(
        (a, b) =>
            Number(!!a.spot.refusal) - Number(!!b.spot.refusal) ||
            a.cost - b.cost
    );

    return ahead[0]?.spot ?? null;
}
