import { clamp } from '@/lib/utils/common/clamp';
import { round4 } from '@/lib/utils/show/layers/simplify';
import type { Box, SlideLayer, Zone } from '@/types/media/show-layers';

const pct = (v: number) => `${round4(v * 100)}%`;

export function zoneBounds(zone: Zone): Box {
    if (zone.shape !== 'poly') return zone.box;

    let x1 = Infinity;

    let y1 = Infinity;

    let x2 = -Infinity;

    let y2 = -Infinity;

    for (let i = 0; i < zone.pts.length; i += 2) {
        x1 = Math.min(x1, zone.pts[i]);
        x2 = Math.max(x2, zone.pts[i]);
        y1 = Math.min(y1, zone.pts[i + 1]);
        y2 = Math.max(y2, zone.pts[i + 1]);
    }

    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function hitZone(zone: Zone, [x, y]: [number, number]): boolean {
    if (zone.shape === 'rect') {
        const b = zone.box;

        return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    }

    if (zone.shape !== 'poly') {
        const { x: bx, y: by, w, h } = zone.box;

        const dx = (x - (bx + w / 2)) / (w / 2);

        const dy = (y - (by + h / 2)) / (h / 2);

        return dx * dx + dy * dy <= 1;
    }

    const { pts } = zone;

    let inside = false;

    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
        const [xi, yi, xj, yj] = [pts[i], pts[i + 1], pts[j], pts[j + 1]];

        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
            inside = !inside;
    }

    return inside;
}

export function translateZone(zone: Zone, dx: number, dy: number): Zone {
    const b = zoneBounds(zone);

    const cx = clamp(dx, -b.x, 1 - b.w - b.x);

    const cy = clamp(dy, -b.y, 1 - b.h - b.y);

    if (zone.shape === 'poly')
        return {
            shape: 'poly',
            pts: zone.pts.map((v, i) => round4(v + (i % 2 === 0 ? cx : cy))),
        };

    return {
        shape: zone.shape,
        box: { ...zone.box, x: round4(b.x + cx), y: round4(b.y + cy) },
    };
}

export function zoneClipPath(zone: Zone): string {
    if (zone.shape === 'poly') {
        const pairs: string[] = [];

        for (let i = 0; i < zone.pts.length; i += 2)
            pairs.push(`${pct(zone.pts[i])} ${pct(zone.pts[i + 1])}`);

        return `polygon(${pairs.join(', ')})`;
    }

    const { x, y, w, h } = zone.box;

    return zone.shape === 'rect'
        ? `inset(${pct(y)} ${pct(1 - x - w)} ${pct(1 - y - h)} ${pct(x)})`
        : `ellipse(${pct(w / 2)} ${pct(h / 2)} at ${pct(x + w / 2)} ${pct(y + h / 2)})`;
}

export const layerZone = (l: SlideLayer): Zone | undefined =>
    l.type === 'effect' || l.type === 'reveal' ? l.zone : undefined;

const EDGE = 0.002;

// Coordinates on a frame edge are pushed out by `bleed` px so a feathered mask never fades at the frame border.
export function zoneSvgPath(
    zone: Zone,
    size: { w: number; h: number },
    bleed = 0
): string {
    const px = (v: number, len: number) => {
        const out = v <= EDGE ? -bleed : v >= 1 - EDGE ? len + bleed : v * len;

        return String(Math.round(out * 10) / 10);
    };

    const X = (v: number) => px(v, size.w);

    const Y = (v: number) => px(v, size.h);

    if (zone.shape === 'poly') {
        const pts: string[] = [];

        for (let i = 0; i < zone.pts.length; i += 2)
            pts.push(`${X(zone.pts[i])} ${Y(zone.pts[i + 1])}`);

        return `M${pts.join(' L')} Z`;
    }

    const { x, y, w, h } = zone.box;

    if (zone.shape === 'rect')
        return `M${X(x)} ${Y(y)} H${X(x + w)} V${Y(y + h)} H${X(x)} Z`;

    const n = (v: number) => String(Math.round(v * 10) / 10);

    const rx = n((w * size.w) / 2);

    const ry = n((h * size.h) / 2);

    const cy = n((y + h / 2) * size.h);

    const left = n(x * size.w);

    const right = n((x + w) * size.w);

    return `M${left} ${cy} A${rx} ${ry} 0 1 0 ${right} ${cy} A${rx} ${ry} 0 1 0 ${left} ${cy} Z`;
}
