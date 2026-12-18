import { Route, Waves } from 'lucide-react';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { isWorldChannelScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainPath } from '@/types/terrain';

const MIN_GAP = 8;

const RIVER_MATERIAL = 'lake';

// A world river cuts the land channel instead of adding a material.
function carveWorldRiver(api: TerrainEditorApi, path: TerrainPath) {
    const { maskSet } = api;

    const scale = maskSet.w / api.scene.size.w;

    const pad = Math.ceil(path.w * scale) + 2;

    const xs = path.pts.map((p) => p[0] * scale);

    const ys = path.pts.map((p) => p[1] * scale);

    const x0 = Math.max(0, Math.floor(Math.min(...xs)) - pad);

    const y0 = Math.max(0, Math.floor(Math.min(...ys)) - pad);

    const x1 = Math.min(maskSet.w, Math.ceil(Math.max(...xs)) + pad);

    const y1 = Math.min(maskSet.h, Math.ceil(Math.max(...ys)) + pad);

    if (x1 <= x0 || y1 <= y0) return;

    const tmp = createMaskSet(x1 - x0, y1 - y0, 1);

    rasterizePath(
        tmp,
        0,
        { pts: path.pts.map(([x, y]): [number, number] => [x * scale - x0, y * scale - y0]), w: path.w * scale },
        { taper: true }
    );

    const slot = worldSlot('land');

    const edit = api.beginMaskEdit();

    edit.write(
        { x0, y0, x1, y1 },
        (set) => {
            const land = set.data[slot.mask];

            for (let y = 0; y < tmp.h; y++) {
                for (let x = 0; x < tmp.w; x++) {
                    const river = tmp.data[0][(y * tmp.w + x) * 4] / 255;

                    if (river === 0) continue;

                    const i = ((y0 + y) * set.w + x0 + x) * 4 + slot.channel;

                    land[i] = land[i] * (1 - river);
                }
            }
        },
        [slot.mask]
    );
    edit.commit();
}

function rasterizeRiver(api: TerrainEditorApi, path: TerrainPath) {
    if (isWorldChannelScene(api.scene)) {
        carveWorldRiver(api, path);

        return;
    }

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
