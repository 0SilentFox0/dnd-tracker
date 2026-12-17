import { Route, Waves } from 'lucide-react';

import type { TerrainToolDef } from '@/lib/hooks/terrain';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import type { TerrainPath } from '@/types/terrain';

const MIN_GAP = 8;

const RIVER_MATERIAL = 'lake';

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

            if (kind === 'river') {
                const index = api.scene.materials.indexOf(RIVER_MATERIAL);

                if (index >= 0) {
                    const scale = api.maskSet.w / api.scene.size.w;

                    rasterizePath(
                        api.maskSet,
                        index,
                        { pts: path.pts.map(([x, y]) => [x * scale, y * scale]), w: path.w * scale },
                        { taper: true }
                    );
                }
            }

            api.updateScene({ paths: [...api.scene.paths, path] });
        },
    };
}
