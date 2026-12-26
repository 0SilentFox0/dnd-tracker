import { clamp } from '@/lib/utils/common/clamp';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { BudgetReason, LayerBudget } from '@/lib/utils/show/layers/budget';
import type {
    LayerAction,
    LayerPreview,
} from '@/lib/utils/show/layers/draft-layers';
import {
    type Handle,
    hitShape,
    resizeBox,
    resizeZone,
    translateShape,
} from '@/lib/utils/show/layers/geometry';
import { newLayerId } from '@/lib/utils/show/layers/ids';
import { round4, simplifyStroke } from '@/lib/utils/show/layers/simplify';
import {
    type CanvasToolId,
    DRAW_TOOLS,
    ZONE_TOOLS,
} from '@/lib/utils/show/layers/tools';
import { layerZone, translateZone } from '@/lib/utils/show/layers/zones';
import type {
    Box,
    DrawShape,
    InkColor,
    InkWidth,
    ShapePatch,
    SlideLayer,
    Zone,
} from '@/types/media/show-layers';

export type Point = [number, number];

export type InkTool = 'pen' | 'line' | 'arrow' | 'rect' | 'ellipse';

export interface InkStyle {
    color: InkColor;
    width: InkWidth;
}

export interface Target {
    layerId: string;
    shapeId?: string;
}

export interface InkGesture {
    tool: InkTool;
    id: string;
    pts: number[];
    square: boolean;
}

export interface EditGesture {
    target: Target;
    handle: Handle | null;
    origin: Point;
    to: Point;
    square: boolean;
    aspect: number;
    orig: DrawShape | Box | Zone;
}

export type Commit =
    | { ok: true; actions: LayerAction[]; select?: Target }
    | { ok: false; reason: BudgetReason | 'shapes' };

export function toolBlocked(
    tool: CanvasToolId,
    budget: LayerBudget | null,
    drawingSelected: boolean
): boolean {
    if (!budget || budget.canAddLayer) return false;

    return (
        tool === 'overlay' ||
        ZONE_TOOLS.has(tool) ||
        (DRAW_TOOLS.has(tool) && !drawingSelected)
    );
}

const cornerHandle = (sx: number, sy: number, ex: number, ey: number) =>
    `${ey < sy ? 'n' : 's'}${ex < sx ? 'w' : 'e'}` as Handle;

export function inkShape(
    g: InkGesture,
    style: InkStyle,
    aspect: number,
    final: boolean
): DrawShape | null {
    const base = { id: g.id, color: style.color, width: style.width };

    if (g.tool === 'pen') {
        const pts = final ? simplifyStroke(g.pts) : g.pts;

        return pts.length < 4 ? null : { ...base, kind: 'stroke', pts };
    }

    const [sx, sy] = g.pts;

    const [ex, ey] = g.pts.slice(-2);

    if (g.tool === 'line' || g.tool === 'arrow')
        return sx === ex && sy === ey
            ? null
            : { ...base, kind: g.tool, pts: [sx, sy, ex, ey] };

    const box = resizeBox(
        { x: sx, y: sy, w: 0, h: 0 },
        cornerHandle(sx, sy, ex, ey),
        [ex, ey],
        { square: g.square, aspect }
    );

    return { ...base, kind: g.tool, box };
}

export function inkPreview(
    g: InkGesture,
    ctx: {
        tools: { style: InkStyle };
        aspect: number;
        drawLayerId: string | null;
    }
): LayerPreview | null {
    const shape = inkShape(g, ctx.tools.style, ctx.aspect, false);

    return shape && { kind: 'shape', layerId: ctx.drawLayerId, shape };
}

export function inkCommit(
    shape: DrawShape,
    ctx: {
        slideId: string;
        budget: LayerBudget;
        drawLayerId: string | null;
    }
): Commit {
    const { slideId, budget, drawLayerId } = ctx;

    const points =
        shape.kind === 'stroke'
            ? shape.pts.length / 2
            : shape.kind === 'line' || shape.kind === 'arrow'
              ? 2
              : 0;

    if (!budget.canAddPoints(points)) return { ok: false, reason: 'points' };

    const withinBudget = (actions: LayerAction[], select?: Target): Commit => {
        const reason = budget.violationAfter(actions);

        return reason
            ? { ok: false, reason }
            : { ok: true, actions, ...(select && { select }) };
    };

    if (drawLayerId) {
        return budget.canAddShape(drawLayerId)
            ? withinBudget([
                  { type: 'shapeAdd', slideId, layerId: drawLayerId, shape },
              ])
            : { ok: false, reason: 'shapes' };
    }

    if (!budget.canAddLayer) return { ok: false, reason: 'layers' };

    const layerId = newLayerId();

    return withinBudget(
        [
            {
                type: 'layerAdd',
                slideId,
                layer: {
                    id: layerId,
                    type: 'drawing',
                    start: 'auto',
                    shapes: [shape],
                },
            },
        ],
        { layerId }
    );
}

export function eraseAlong(
    layers: SlideLayer[],
    path: { from: Point; to: Point },
    view: { aspect: number; tol: number }
): Target[] {
    const { from, to } = path;

    const steps = Math.max(
        1,
        Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.01)
    );

    const hits: Target[] = [];

    for (let i = 0; i <= steps; i++) {
        const p: Point = [
            from[0] + ((to[0] - from[0]) * i) / steps,
            from[1] + ((to[1] - from[1]) * i) / steps,
        ];

        for (const layer of layers)
            if (layer.type === 'drawing')
                for (const shape of layer.shapes)
                    if (hitShape(shape, p, view.aspect, view.tol))
                        hits.push({ layerId: layer.id, shapeId: shape.id });
    }

    return hits;
}

export const erasePreview = (hits: Target[]): LayerPreview | null =>
    hits.length
        ? {
              kind: 'erase',
              layerId: hits[0].layerId,
              shapeIds: hits.flatMap((h) => h.shapeId ?? []),
          }
        : null;

export function startEdit(
    layers: SlideLayer[],
    target: Target,
    pick: { handle: Handle | null; origin: Point; aspect: number }
): EditGesture | null {
    const layer = layers.find((l) => l.id === target.layerId);

    const orig =
        layer?.type === 'drawing'
            ? layer.shapes.find((s) => s.id === target.shapeId)
            : layer?.type === 'image'
              ? layer.box
              : layer && layerZone(layer);

    return orig
        ? {
              target,
              ...pick,
              to: pick.origin,
              square: false,
              orig,
          }
        : null;
}

const isShape = (v: DrawShape | Box | Zone): v is DrawShape => 'kind' in v;

const isZone = (v: DrawShape | Box | Zone): v is Zone => 'shape' in v;

function editNext(g: EditGesture): DrawShape | Box | Zone {
    const dx = g.to[0] - g.origin[0];

    const dy = g.to[1] - g.origin[1];

    const opts = { square: g.square, aspect: g.aspect };

    const { orig, handle } = g;

    if (isZone(orig))
        return handle
            ? resizeZone(orig, handle, g.to, opts)
            : translateZone(orig, dx, dy);

    if (!isShape(orig)) {
        if (handle) return resizeBox(orig, handle, g.to, opts);

        return {
            ...orig,
            x: round4(clamp(orig.x + dx, 0, 1 - orig.w)),
            y: round4(clamp(orig.y + dy, 0, 1 - orig.h)),
        };
    }

    if (!handle) return translateShape(orig, dx, dy);

    if (orig.kind === 'rect' || orig.kind === 'ellipse')
        return { ...orig, box: resizeBox(orig.box, handle, g.to, opts) };

    if (orig.kind === 'line' || orig.kind === 'arrow') {
        const pts: [number, number, number, number] = [...orig.pts];

        const i = handle === 'p0' ? 0 : 2;

        pts[i] = g.to[0];
        pts[i + 1] = g.to[1];

        return { ...orig, pts };
    }

    return orig;
}

export function editPreview(g: EditGesture): LayerPreview {
    const next = editNext(g);

    const { layerId } = g.target;

    if (isZone(next)) return { kind: 'moveZone', layerId, zone: next };

    return isShape(next)
        ? { kind: 'moveShape', layerId, shape: next }
        : { kind: 'moveBox', layerId, box: next };
}

export const editChanged = (g: EditGesture) => !jsonEqual(editNext(g), g.orig);

function patchOf(shape: DrawShape): ShapePatch {
    switch (shape.kind) {
        case 'text':
            return { at: shape.at };
        case 'rect':
        case 'ellipse':
            return { box: shape.box };
        default:
            return { pts: shape.pts };
    }
}

export function editAction(g: EditGesture, slideId: string): LayerAction {
    const next = editNext(g);

    const { layerId, shapeId } = g.target;

    if (isZone(next))
        return { type: 'layerUpdate', slideId, layerId, patch: { zone: next } };

    return isShape(next) && shapeId
        ? {
              type: 'shapeUpdate',
              slideId,
              layerId,
              shapeId,
              patch: patchOf(next),
          }
        : {
              type: 'layerUpdate',
              slideId,
              layerId,
              patch: { box: next as Box },
          };
}
