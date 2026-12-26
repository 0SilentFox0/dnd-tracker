import type { Point } from './layer-gestures';

import { POLY_POINTS_MAX } from '@/lib/constants/media/show';
import { zoneFromDrag } from '@/lib/utils/show/layers/geometry';
import { newLayerId } from '@/lib/utils/show/layers/ids';
import { zoneBounds } from '@/lib/utils/show/layers/zones';
import type { EffectKind, SlideLayer, Zone, ZoneShape } from '@/types/media/show-layers';

export const POLY_CLOSE_PX = 10;

const SAME_POINT = 0.001;

export type ZoneDraftState =
    | {
          kind: 'drag';
          shape: 'rect' | 'ellipse';
          from: Point;
          to: Point;
          square: boolean;
      }
    | { kind: 'poly'; pts: number[]; cursor: Point | null };

export function dragZone(
    d: Extract<ZoneDraftState, { kind: 'drag' }>,
    aspect: number
): Zone | null {
    return zoneFromDrag(d.shape, d.from, d.to, { square: d.square, aspect });
}

export function polyAdd(
    pts: number[],
    p: Point,
    closeTol: number,
    aspect = 1
): { pts: number[]; closed: boolean } {
    const dist = (x: number, y: number) =>
        Math.hypot(p[0] - x, (p[1] - y) / aspect);

    if (pts.length >= 6 && dist(pts[0], pts[1]) <= closeTol)
        return { pts, closed: true };

    const n = pts.length;

    if (n && dist(pts[n - 2], pts[n - 1]) < SAME_POINT)
        return { pts, closed: false };

    const next = [...pts, p[0], p[1]];

    return { pts: next, closed: next.length / 2 >= POLY_POINTS_MAX };
}

export const polyZone = (pts: number[]): Zone | null =>
    pts.length < 6 ? null : { shape: 'poly', pts };

export function effectLayer(
    kind: EffectKind,
    zone: Zone | undefined
): SlideLayer {
    return {
        id: newLayerId(),
        type: 'effect',
        start: 'auto',
        kind,
        intensity: 2,
        ...(zone && kind !== 'lightning' && { zone }),
    };
}

export const revealLayer = (zone: Zone): SlideLayer => ({
    id: newLayerId(),
    type: 'reveal',
    start: 'auto',
    zone,
    cover: 'dark',
});

export type ZoneTool = 'zoneEffect' | 'zoneReveal';

export interface ZoneGesture {
    tool: ZoneTool;
    shape: ZoneShape;
    from: Point;
    to: Point;
    square: boolean;
}

export type ZoneOutcome =
    | { draft: ZoneDraftState }
    | { layer: SlideLayer }
    | { picker: { at: Point; zone?: Zone } }
    | null;

function zoneFinish(
    tool: ZoneTool,
    zone: Zone | null,
    at: Point
): ZoneOutcome {
    if (tool === 'zoneReveal') return zone ? { layer: revealLayer(zone) } : null;

    if (!zone) return { picker: { at } };

    const b = zoneBounds(zone);

    return { picker: { at: [b.x + b.w / 2, b.y + b.h / 2], zone } };
}

export function zoneRelease(
    g: ZoneGesture,
    active: boolean,
    ctx: { aspect: number; draft: ZoneDraftState | null; closeTol: number }
): ZoneOutcome {
    if (g.shape !== 'poly') {
        const zone = active
            ? dragZone(
                  {
                      kind: 'drag',
                      shape: g.shape,
                      from: g.from,
                      to: g.to,
                      square: g.square,
                  },
                  ctx.aspect
              )
            : null;

        return zoneFinish(g.tool, zone, g.to);
    }

    const next = polyAdd(
        ctx.draft?.kind === 'poly' ? ctx.draft.pts : [],
        g.to,
        ctx.closeTol,
        ctx.aspect
    );

    return next.closed
        ? zoneFinish(g.tool, polyZone(next.pts), g.to)
        : { draft: { kind: 'poly', pts: next.pts, cursor: null } };
}

export function polyClose(
    tool: ZoneTool,
    draft: ZoneDraftState | null
): ZoneOutcome {
    const zone = draft?.kind === 'poly' ? polyZone(draft.pts) : null;

    return draft?.kind === 'poly' && zone
        ? zoneFinish(tool, zone, [draft.pts[0], draft.pts[1]])
        : null;
}
