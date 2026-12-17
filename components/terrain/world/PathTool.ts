import { Route, Waves } from 'lucide-react';

import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import type { TerrainPath } from '@/types/terrain';

const MIN_GAP = 8;

const RIVER_MATERIAL = 'lake';

function rasterizeRiver(api: TerrainEditorApi, path: TerrainPath) {
    const index = api.ensureMaterial(RIVER_MATERIAL);

    if (index < 0) return;

    const scale = api.maskSet.w / api.scene.size.w;

    const scaled = { pts: path.pts.map(([x, y]): [number, number] => [x * scale, y * scale]), w: path.w * scale };

    const pad = Math.ceil(scaled.w) + 2;

    const xs = scaled.pts.map((p) => p[0]);

    const ys = scaled.pts.map((p) => p[1]);

    const edit = api.beginMaskEdit();

    edit.write(
        {
            x0: Math.floor(Math.min(...xs)) - pad,
            y0: Math.floor(Math.min(...ys)) - pad,
            x1: Math.ceil(Math.max(...xs)) + pad,
            y1: Math.ceil(Math.max(...ys)) + pad,
        },
        (set) => rasterizePath(set, index, scaled, { taper: true })
    );
    edit.commit();
}

interface PathToolOptions {
    kind: 'river' | 'road';
    width: number;
}

export function createPathTool({ kind, width }: PathToolOptions): TerrainToolDef {
    let pts: [number, number][] = [];

    return {
        id: kind,
        icon: kind === 'river' ? Waves : Route,
        hotkey: kind === 'river' ? 'R' : 'D',
        labelKey: `world.tools.${kind}`,
        onPointer(phase, point, api) {
            if (phase === 'down') {
                pts = [[point.x, point.y]];

                return;
            }

            const last = pts[pts.length - 1];

            if (phase === 'move') {
                if (last && Math.hypot(point.x - last[0], point.y - last[1]) >= MIN_GAP) {
                    pts.push([point.x, point.y]);
                }

                return;
            }

            if (pts.length < 2) {
                pts = [];

                return;
            }

            const path: TerrainPath = { kind, pts, w: width };

            pts = [];

            if (kind === 'river') rasterizeRiver(api, path);

            api.updateScene({ paths: [...api.scene.paths, path] });
        },
    };
}
