import { Route, Waves } from 'lucide-react';

import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import type { PathDraft } from '@/lib/utils/terrain/paths/draft';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { pathAt, smoothStroke } from '@/lib/utils/terrain/paths/smooth';
import { isWorldChannelScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainPath } from '@/types/maps/terrain';

// Scene units; the smoothing pass evens the spacing out afterwards.
const MIN_GAP = 4;

const RIVER_MATERIAL = 'lake';

const RIVER_GROWTH = 2.2;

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
    /** Scene units; a function follows a slider. */
    width: number | ((size: { w: number; h: number }) => number);
    draft?: PathDraft;
    /** Road kind; read at stroke end. */
    style?: () => 'tract' | 'trail';
}

export function createPathTool({ kind, width, draft, style }: PathToolOptions): TerrainToolDef {
    let pts: [number, number][] = [];

    let removing = false;

    const widthNow = (api: TerrainEditorApi) => (typeof width === 'number' ? width : width(api.scene.size));

    const publish = (api: TerrainEditorApi) =>
        draft?.set(pts.length ? { kind, width: widthNow(api), roadStyle: style?.(), pts: [...pts] } : null);

    return {
        id: kind,
        icon: kind === 'river' ? Waves : Route,
        hotkey: kind === 'river' ? 'R' : 'D',
        group: 'lines',
        labelKey: `world.tools.${kind}`,
        hintKey: `world.hints.${kind}`,
        cursor: (api) => ({ size: widthNow(api) / 2, dashed: false }),
        onPointer(phase, point, api) {
            if (phase === 'down') {
                if (point.alt) {
                    removing = true;

                    const index = pathAt(api.scene.paths, point, kind);

                    if (index >= 0) api.updateScene({ paths: api.scene.paths.filter((_, i) => i !== index) });

                    return;
                }

                removing = false;
                pts = [[point.x, point.y]];
                publish(api);

                return;
            }

            if (removing) {
                if (phase === 'up') removing = false;

                return;
            }

            const last = pts[pts.length - 1];

            if (phase === 'move') {
                if (last && Math.hypot(point.x - last[0], point.y - last[1]) >= MIN_GAP) {
                    pts.push([point.x, point.y]);
                    publish(api);
                }

                return;
            }

            const raw = pts;

            pts = [];
            draft?.set(null);

            if (raw.length < 2) return;

            const w = widthNow(api);

            const smooth = smoothStroke(raw, w);

            const path: TerrainPath = { kind, pts: smooth, w };

            if (kind === 'river') path.ws = smooth.map((_, i) => w * (1 + (RIVER_GROWTH - 1) * (i / (smooth.length - 1))));

            if (kind === 'road' && style) path.style = style();

            if (kind === 'river' && !isWorldChannelScene(api.scene)) rasterizeRiver(api, path);

            api.updateScene({ paths: [...api.scene.paths, path] });
        },
    };
}
