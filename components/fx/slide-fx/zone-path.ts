import type { ZoneSource } from './types';

interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

const FULL: Box = { x: 0, y: 0, w: 1, h: 1 };

export function zoneBox(zone: ZoneSource | undefined): Box {
    if (!zone) return FULL;

    if (zone.shape !== 'poly') return zone.box;

    const xs = zone.pts.filter((_, i) => i % 2 === 0);

    const ys = zone.pts.filter((_, i) => i % 2 === 1);

    const x = Math.min(...xs);

    const y = Math.min(...ys);

    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function traceZone(
    g: CanvasRenderingContext2D,
    zone: ZoneSource,
    px: { width: number; height: number },
    origin: { x: number; y: number }
) {
    g.beginPath();

    if (zone.shape === 'poly') {
        for (let i = 0; i < zone.pts.length; i += 2) {
            const x = zone.pts[i] * px.width - origin.x;

            const y = zone.pts[i + 1] * px.height - origin.y;

            if (i === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
        }

        g.closePath();

        return;
    }

    const x = zone.box.x * px.width - origin.x;

    const y = zone.box.y * px.height - origin.y;

    const w = zone.box.w * px.width;

    const h = zone.box.h * px.height;

    if (zone.shape === 'rect') g.rect(x, y, w, h);
    else g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
}
