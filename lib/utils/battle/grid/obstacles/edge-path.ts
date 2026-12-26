import { edgeSegment } from './edge-keys';

import type { GridKind } from '@/types/battle/grid';

function vertexKeys(grid: GridKind, edge: string): string[] {
    return edgeSegment(grid, edge).map(
        (p) => `${Math.round(p.x)},${Math.round(p.y)}`
    );
}

function share(grid: GridKind, a: string, b: string): boolean {
    const va = vertexKeys(grid, a);

    return vertexKeys(grid, b).some((v) => va.includes(v));
}

type Pt = { x: number; y: number };

/** Edges on the way of a pointer from one point to the next, looked up at every `step`: a quick drag reports few points. */
export function edgesBetween(from: Pt, to: Pt, step: number, edgeAt: (x: number, y: number) => string | null): string[] {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step));

    const out: string[] = [];

    for (let i = 1; i <= steps; i++) {
        const edge = edgeAt(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);

        if (edge && edge !== out[out.length - 1]) out.push(edge);
    }

    return out;
}

export function connectedEdgePath(grid: GridKind, sampled: string[]): string[] {
    const out: string[] = [];

    for (const edge of sampled) {
        if (out.includes(edge)) continue;

        while (out.length >= 2 && share(grid, out[out.length - 2], edge))
            out.pop();

        out.push(edge);
    }

    return out;
}
