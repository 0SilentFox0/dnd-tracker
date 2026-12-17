import { buildingPolygon, polygonBounds } from '@/lib/utils/terrain/buildings/geometry';
import type { Building, TerrainPath } from '@/types/terrain';

const CELL = 48;


function cellsOf(x0: number, y0: number, x1: number, y1: number) {
    const out: string[] = [];

    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) out.push(`${cx},${cy}`);
    }

    return out;
}

interface Entry<T> {
    item: T;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

export class SpatialIndex<T> {
    private cells = new Map<string, Entry<T>[]>();

    add(item: T, x0: number, y0: number, x1: number, y1: number) {
        const entry = { item, x0, y0, x1, y1 };

        for (const key of cellsOf(x0, y0, x1, y1)) {
            const list = this.cells.get(key);

            if (list) list.push(entry);
            else this.cells.set(key, [entry]);
        }
    }

    /** Items whose bounds touch the query bounds (grown by `pad`). */
    near(x0: number, y0: number, x1: number, y1: number, pad = 2): T[] {
        const seen = new Set<Entry<T>>();

        for (const key of cellsOf(x0 - pad, y0 - pad, x1 + pad, y1 + pad)) {
            for (const e of this.cells.get(key) ?? []) {
                if (e.x0 <= x1 + pad && e.x1 >= x0 - pad && e.y0 <= y1 + pad && e.y1 >= y0 - pad) seen.add(e);
            }
        }

        return [...seen].map((e) => e.item);
    }
}

export function indexPath(index: SpatialIndex<TerrainPath>, path: TerrainPath) {
    const half = path.w / 2;

    for (let i = 1; i < path.pts.length; i++) {
        const [ax, ay] = path.pts[i - 1];

        const [bx, by] = path.pts[i];

        index.add(
            { kind: path.kind, w: path.w, pts: [path.pts[i - 1], path.pts[i]] },
            Math.min(ax, bx) - half,
            Math.min(ay, by) - half,
            Math.max(ax, bx) + half,
            Math.max(ay, by) + half
        );
    }
}

export function indexBuilding(index: SpatialIndex<Building>, b: Building) {
    const bb = polygonBounds(buildingPolygon(b));

    index.add(b, bb.x0, bb.y0, bb.x1, bb.y1);
}
