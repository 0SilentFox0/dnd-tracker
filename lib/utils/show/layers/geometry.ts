import {
    INK_WIDTH_FRACTION,
    TEXT_SIZE_FRACTION,
    ZONE_MIN_SPAN,
} from '@/lib/constants/media/show';
import { clamp } from '@/lib/utils/common/clamp';
import { distToSegment } from '@/lib/utils/common/geometry/segment';
import { round4 } from '@/lib/utils/show/layers/simplify';
import { hitZone, layerZone } from '@/lib/utils/show/layers/zones';
import type { Box, DrawShape, SlideLayer, Zone } from '@/types/media/show-layers';

export interface Size {
    width: number;
    height: number;
}

export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}

export type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'p0' | 'p1';

// object-position semantics: offset = (container - image) * pct
export function imageRect(
    box: Size,
    natural: Size,
    fit: 'contain' | 'cover',
    focus = { x: 0.5, y: 0.5 }
): Rect | null {
    if (!box.width || !box.height || !natural.width || !natural.height)
        return null;

    const s = (fit === 'cover' ? Math.max : Math.min)(
        box.width / natural.width,
        box.height / natural.height
    );

    const width = natural.width * s;

    const height = natural.height * s;

    const f = fit === 'cover' ? focus : { x: 0.5, y: 0.5 };

    return {
        left: (box.width - width) * f.x,
        top: (box.height - height) * f.y,
        width,
        height,
    };
}

export const toImagePoint = (
    c: { x: number; y: number },
    f: Rect
): [number, number] => [
    round4(clamp((c.x - f.left) / f.width, 0, 1)),
    round4(clamp((c.y - f.top) / f.height, 0, 1)),
];

const MIN_SPAN = 0.005;

const boxOf = (x1: number, y1: number, x2: number, y2: number): Box => ({
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
});

function pointsBounds(pts: readonly number[]): Box {
    let x1 = Infinity;

    let y1 = Infinity;

    let x2 = -Infinity;

    let y2 = -Infinity;

    for (let i = 0; i < pts.length; i += 2) {
        x1 = Math.min(x1, pts[i]);
        x2 = Math.max(x2, pts[i]);
        y1 = Math.min(y1, pts[i + 1]);
        y2 = Math.max(y2, pts[i + 1]);
    }

    return boxOf(x1, y1, x2, y2);
}

export function shapeBounds(shape: DrawShape, aspect: number): Box {
    switch (shape.kind) {
        case 'stroke':
        case 'line':
        case 'arrow':
            return pointsBounds(shape.pts);
        case 'rect':
        case 'ellipse':
            return shape.box;
        case 'text': {
            const size = TEXT_SIZE_FRACTION[shape.size];

            return {
                x: shape.at[0],
                y: shape.at[1],
                w: shape.text.length * size * 0.55,
                h: size * 1.2 * aspect,
            };
        }
    }
}

const inBox = (b: Box, [x, y]: [number, number]) =>
    x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export function hitShape(
    shape: DrawShape,
    p: [number, number],
    aspect: number,
    tol: number
): boolean {
    switch (shape.kind) {
        case 'stroke':
        case 'line':
        case 'arrow': {
            const reach = tol + INK_WIDTH_FRACTION[shape.width] / 2;

            const { pts } = shape;

            const py = p[1] / aspect;

            if (pts.length === 2)
                return Math.hypot(p[0] - pts[0], py - pts[1] / aspect) <= reach;

            for (let i = 0; i + 3 < pts.length; i += 2)
                if (
                    distToSegment(
                        p[0],
                        py,
                        pts[i],
                        pts[i + 1] / aspect,
                        pts[i + 2],
                        pts[i + 3] / aspect
                    ) <= reach
                )
                    return true;

            return false;
        }
        case 'rect':
        case 'ellipse':
            return inBox(shape.box, p);
        case 'text':
            return inBox(shapeBounds(shape, aspect), p);
    }
}

export function hitLayer(
    layers: SlideLayer[],
    p: [number, number],
    aspect: number,
    tol: number
): { layerId: string; shapeId?: string } | null {
    const hitZoned = (type: 'reveal' | 'effect') => {
        for (let li = layers.length - 1; li >= 0; li--) {
            const layer = layers[li];

            const zone = layer.type === type ? layerZone(layer) : undefined;

            if (zone && hitZone(zone, p)) return { layerId: layer.id };
        }

        return null;
    };

    const reveal = hitZoned('reveal');

    if (reveal) return reveal;

    for (let li = layers.length - 1; li >= 0; li--) {
        const layer = layers[li];

        if (layer.type !== 'drawing') continue;

        for (let i = layer.shapes.length - 1; i >= 0; i--)
            if (hitShape(layer.shapes[i], p, aspect, tol))
                return { layerId: layer.id, shapeId: layer.shapes[i].id };
    }

    const effect = hitZoned('effect');

    if (effect) return effect;

    for (let li = layers.length - 1; li >= 0; li--) {
        const layer = layers[li];

        if (layer.type === 'image' && inBox(layer.box, p))
            return { layerId: layer.id };
    }

    return null;
}

const clampBox = (b: Box, dx: number, dy: number): [number, number] => [
    clamp(dx, -b.x, 1 - b.w - b.x),
    clamp(dy, -b.y, 1 - b.h - b.y),
];

export function translateShape(
    shape: DrawShape,
    dx: number,
    dy: number
): DrawShape {
    switch (shape.kind) {
        case 'stroke':
        case 'line':
        case 'arrow': {
            const b = pointsBounds(shape.pts);

            const [cx, cy] = clampBox(b, dx, dy);

            const pts = shape.pts.map((v, i) =>
                round4(v + (i % 2 === 0 ? cx : cy))
            );

            return { ...shape, pts } as DrawShape;
        }
        case 'rect':
        case 'ellipse': {
            const [cx, cy] = clampBox(shape.box, dx, dy);

            return {
                ...shape,
                box: {
                    ...shape.box,
                    x: round4(shape.box.x + cx),
                    y: round4(shape.box.y + cy),
                },
            };
        }
        case 'text':
            return {
                ...shape,
                at: [
                    round4(clamp(shape.at[0] + dx, 0, 1)),
                    round4(clamp(shape.at[1] + dy, 0, 1)),
                ],
            };
    }
}

export function resizeBox(
    box: Box,
    handle: Handle,
    to: [number, number],
    opts: { square: boolean; aspect: number }
): Box {
    const [tx, ty] = [clamp(to[0], 0, 1), clamp(to[1], 0, 1)];

    const left = handle === 'nw' || handle === 'sw';

    const top = handle === 'nw' || handle === 'ne';

    const ax = left ? box.x + box.w : box.x;

    const ay = top ? box.y + box.h : box.y;

    let w = Math.abs(tx - ax);

    let h = Math.abs(ty - ay);

    if (opts.square) {
        const maxW = left ? ax : 1 - ax;

        const maxH = top ? ay : 1 - ay;

        const wanted = Math.max(w, h / opts.aspect);

        w = Math.min(wanted, maxW, maxH / opts.aspect);
        h = w * opts.aspect;
    }

    w = Math.max(w, MIN_SPAN);
    h = Math.max(h, MIN_SPAN);

    const x = left ? ax - w : ax;

    const y = top ? ay - h : ay;

    return { x: round4(x), y: round4(y), w: round4(w), h: round4(h) };
}

export function resizeZone(
    zone: Zone,
    handle: Handle,
    to: [number, number],
    opts: { square: boolean; aspect: number }
): Zone {
    return zone.shape === 'poly'
        ? zone
        : { shape: zone.shape, box: resizeBox(zone.box, handle, to, opts) };
}

export function zoneFromDrag(
    shape: 'rect' | 'ellipse',
    a: [number, number],
    b: [number, number],
    opts: { square: boolean; aspect: number }
): Zone | null {
    const left = b[0] < a[0];

    const top = b[1] < a[1];

    const handle = `${top ? 'n' : 's'}${left ? 'w' : 'e'}` as Handle;

    const anchored = resizeBox({ x: a[0], y: a[1], w: 0, h: 0 }, handle, b, opts);

    return anchored.w < ZONE_MIN_SPAN || anchored.h < ZONE_MIN_SPAN
        ? null
        : { shape, box: anchored };
}

export function initialOverlayBox(
    imageAspect: number,
    overlayAspect: number | null
): Box {
    const w = 0.3;

    const ratio = overlayAspect ?? 1;

    const h = (w * imageAspect) / ratio;

    return {
        x: round4((1 - w) / 2),
        y: round4((1 - Math.min(h, 1)) / 2),
        w,
        h: round4(Math.min(h, 1)),
    };
}

export function arrowHead(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    len: number
): number[] {
    const a = Math.atan2(y2 - y1, x2 - x1);

    const spread = Math.PI / 7;

    return [
        x2 - len * Math.cos(a - spread),
        y2 - len * Math.sin(a - spread),
        x2,
        y2,
        x2 - len * Math.cos(a + spread),
        y2 - len * Math.sin(a + spread),
    ];
}
