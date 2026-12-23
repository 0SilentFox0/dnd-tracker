import { settlementOf, type Spot, type Toolkit } from './settlementToolkit';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { type Bundle, clusterTick, dockFree, makeBundle, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, Settlement } from '@/types/terrain';

const CLICK_SLOP = 8;

const SNAP_TOWER = 14;

/** What the place tool does between a press and its release. */
export interface PlaceGesture {
    move(api: TerrainEditorApi, s: Settlement, at: Spot): void;
    end(api: TerrainEditorApi, s: Settlement, at: Spot): void;
    /** Esc drops it and nothing is placed. */
    cancellable?: boolean;
}

interface Press {
    t: Toolkit;
    api: TerrainEditorApi;
    s: Settlement;
    at: Spot;
    /** Alt: place even where the rules refuse. */
    force: boolean;
}

const roadWidth = (road: 'path' | 'dirt' | 'street') => (road === 'path' ? 6 : road === 'street' ? 15 : 11);

function place(t: Toolkit, api: TerrainEditorApi, s: Settlement, at: Spot, force: boolean) {
    const st = t.ref.current;

    const bundle = makeBundle(s, st.brush, at.x, at.y, st, { seed: st.vseed });

    if (!bundle) return t.setStatus('needWater');

    const reason = st.brush === 'dock' ? null : validate(s, bundle);

    if (reason && !force) return t.setStatus(reason);

    api.updateScene({ settlement: commitBundle(s, bundle) });
    t.set({ vseed: st.vseed + 1 });
    t.setStatus(null);
}

function clickGesture({ t, at: from, force }: Press): PlaceGesture {
    let moved = 0;

    return {
        move(_api, _s, at) {
            moved = Math.max(moved, Math.hypot(at.x - from.x, at.y - from.y));
        },
        end(api, s, at) {
            if (moved < CLICK_SLOP) place(t, api, s, at, force);
        },
    };
}

/** Scatters clusters along the drag; the whole drag is one undo step. */
function groupGesture({ t, api: pressed, s: start, at: from }: Press): PlaceGesture {
    let last = from;

    let travelled = 0;

    let dir = 0;

    let ticks = 0;

    let changed = 0;

    const scatter = (api: TerrainEditorApi, at: Spot) => {
        const s = settlementOf(api);

        if (!s) return;

        const st = t.ref.current;

        const bundles = clusterTick(s, st.brush, at, st, dir, mulberry32(st.vseed * 7919 + ticks++));

        if (!bundles.length) return;

        changed += bundles.length;
        api.updateScene({ settlement: bundles.reduce<Settlement>((cur, b) => commitBundle(cur, b), s) }, { undoable: false });
    };

    scatter(pressed, from);

    return {
        move(api, _s, at) {
            const d = Math.hypot(at.x - last.x, at.y - last.y);

            if (d > 0) {
                dir = Math.atan2(at.y - last.y, at.x - last.x);
                travelled += d;
                last = at;
            }

            if (travelled >= 54 - 38 * t.ref.current.dens) {
                travelled = 0;
                scatter(api, at);
            }
        },
        end(api) {
            if (changed) api.updateScene({ settlement: api.scene.settlement ?? start }, { before: { settlement: start } });
        },
    };
}

const snapToTower = (s: Settlement, at: Spot): Pt => {
    const tower = s.utowers.find((u) => Math.hypot(u.x - at.x, u.y - at.y) < SNAP_TOWER);

    return tower ? [tower.x, tower.y] : [at.x, at.y];
};

/** Walls, roads and docks, drawn from the press to the release. */
function lineGesture({ t, s: pressed, at: from, force }: Press): PlaceGesture {
    const endAt = (s: Settlement, at: Spot): Pt => (t.ref.current.brush === 'wall' ? snapToTower(s, at) : [at.x, at.y]);

    const a = endAt(pressed, from);

    let b = a;

    const pts: Pt[] = [[from.x, from.y]];

    const bundleTo = (s: Settlement, at: Spot): Bundle | null => {
        const st = t.ref.current;

        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (st.brush === 'dock') return dockFree(s, a, b, mulberry32(st.vseed * 7919 + 1));

        if (len < 20) return null;

        if (st.brush === 'wall') return wallBundle(s, a, b);

        return st.brush === 'road' && pts.length >= 2 ? roadBundle(s, [...pts.slice(0, -1), [at.x, at.y]], st.road) : null;
    };

    return {
        cancellable: true,
        move(_api, s, at) {
            const { brush, road } = t.ref.current;

            b = endAt(s, at);

            const tail = pts[pts.length - 1];

            if (Math.hypot(at.x - tail[0], at.y - tail[1]) >= 6) pts.push([at.x, at.y]);

            if (brush === 'wall' || brush === 'road' || brush === 'dock')
                t.setGhost({
                    bundle: null,
                    reason: null,
                    at: { x: b[0], y: b[1] },
                    line: { kind: brush, a, b, pts, width: roadWidth(road) },
                });
        },
        end(api, s, at) {
            if (t.ref.current.brush === 'dock' && Math.hypot(b[0] - a[0], b[1] - a[1]) < 16) return place(t, api, s, at, force);

            const add = bundleTo(s, at);

            if (add) api.updateScene({ settlement: commitBundle(s, add) });
        },
    };
}

export function startPlacing(press: Press): PlaceGesture {
    const { brush, mode } = press.t.ref.current;

    const flags = PALETTE_FLAGS[brush];

    if (flags.line || flags.drag) return lineGesture(press);

    return mode === 'group' && flags.cl ? groupGesture(press) : clickGesture(press);
}
