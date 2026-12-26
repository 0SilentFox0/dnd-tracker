import { missingFor, settlementOf, shoreOfPaint, type Spot, type Toolkit } from './settlementToolkit';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { type Bundle, clusterTick, dockFree, makeBundle, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { bundleSpan } from '@/lib/utils/terrain/settlement/edit/footprints';
import { commitPlacement } from '@/lib/utils/terrain/settlement/edit/gates';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Pt, Settlement } from '@/types/maps/terrain';

const CLICK_SLOP = 8;

/** How far a drag goes on before it tries a refused place again. */
const RETRY_STEP = 6;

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

function place(t: Toolkit, api: TerrainEditorApi, s: Settlement, at: Spot, force: boolean, opts?: { undoable: boolean }): Bundle | null {
    const st = t.ref.current;

    const painted = shoreOfPaint(api);

    const bundle = makeBundle(s, st.brush, at.x, at.y, st, { seed: st.vseed, painted });

    const reason = !bundle ? missingFor(st.brush) : st.brush === 'dock' ? null : validate(s, bundle, painted);

    if (!bundle || (reason && !force)) {
        t.setStatus(reason);

        return null;
    }

    api.updateScene({ settlement: commitPlacement(s, bundle, painted) }, opts);
    t.set({ vseed: st.vseed + 1 });
    t.setStatus(null);

    return bundle;
}

const isClick = (from: Spot, to: Spot) => Math.hypot(to.x - from.x, to.y - from.y) < CLICK_SLOP;

/** One object; a hand that moved on during the press still means the place it pressed. */
const singleGesture = ({ t, at: from, force }: Press): PlaceGesture => ({
    move: () => undefined,
    end: (api, s, at) => void place(t, api, s, isClick(from, at) ? at : from, force),
});

/** A click places one object; a drag lines them up from the press on, side by side, as one undo step. */
function rowGesture({ t, s: start, at: from, force }: Press): PlaceGesture {
    let dragged = false;

    let placed: Spot | null = null;

    let gap = 0;

    let tried = from;

    const add = (api: TerrainEditorApi, at: Spot) => {
        const s = settlementOf(api);

        if (!s || (placed && Math.hypot(at.x - placed.x, at.y - placed.y) < gap)) return;

        tried = at;

        const bundle = place(t, api, s, at, force, { undoable: false });

        if (!bundle) return;

        placed = at;
        gap = bundleSpan(bundle);
    };

    return {
        move(api, _s, at) {
            if (!dragged && isClick(from, at)) return;

            if (!dragged) add(api, from);

            dragged = true;

            if (Math.hypot(at.x - tried.x, at.y - tried.y) >= RETRY_STEP) add(api, at);
        },
        end(api, s, at) {
            if (!dragged) place(t, api, s, at, force);
            else if (placed) api.updateScene({ settlement: s }, { before: { settlement: start } });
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

        const bundles = clusterTick(s, st.brush, at, st, dir, mulberry32(st.vseed * 7919 + ticks++), shoreOfPaint(api));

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

    const bundleTo = (api: TerrainEditorApi, s: Settlement, at: Spot): Bundle | null => {
        const st = t.ref.current;

        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (st.brush === 'dock') return dockFree(s, a, b, mulberry32(st.vseed * 7919 + 1), shoreOfPaint(api));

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
            if (t.ref.current.brush === 'dock' && Math.hypot(b[0] - a[0], b[1] - a[1]) < 16) return void place(t, api, s, at, force);

            const add = bundleTo(api, s, at);

            if (add) api.updateScene({ settlement: commitPlacement(s, add, shoreOfPaint(api)) });
        },
    };
}

export function startPlacing(press: Press): PlaceGesture {
    const { brush, mode } = press.t.ref.current;

    const flags = PALETTE_FLAGS[brush];

    if (flags.line || flags.drag) return lineGesture(press);

    if (!flags.cl) return singleGesture(press);

    return mode === 'group' ? groupGesture(press) : rowGesture(press);
}
