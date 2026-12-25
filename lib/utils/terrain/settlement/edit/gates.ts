import { GATE_CLEAR, wallRuns } from '@/lib/utils/canvas/terrain/settlement/fortif';
import { clamp } from '@/lib/utils/common/clamp';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { type Factory, tempIds } from '@/lib/utils/terrain/settlement/edit/factory-kit';
import { type Bundle, emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import type { PaintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { closed, distPoly, segInt } from '@/lib/utils/terrain/settlement/geometry';
import { shownGates } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, Settlement } from '@/types/terrain';

const FLANK = 17;

const SNAP_WALL = 60;

/** Two gates closer than this would overlap. */
const GATE_GAP = 40;

interface GateSpot {
    x: number;
    y: number;
    /** Direction of the passage, across the wall. */
    a: number;
}

const near = (list: readonly { x: number; y: number }[], p: { x: number; y: number }, d: number) => list.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < d);

const wallLines = (s: Settlement): Pt[][] => [...wallRuns(s), ...(s.castle ? [closed(s.castle.poly)] : []), ...s.uwalls.map((w) => w.run)];

export const gateTaken = (s: Settlement, p: { x: number; y: number }) => near(shownGates(s), p, GATE_GAP);

/** A gate put into an existing wall, not a building that brings its own. */
export const isLoneGate = (add: Bundle) => add.ugates.length > 0 && !add.uwalls.length;

export function addGate(add: Bundle, spot: GateSpot, nextId: () => number, towerR = 9.5): Bundle {
    add.ugates.push({ id: nextId(), ...spot });

    for (const sd of [-1, 1]) {
        add.utowers.push({
            id: nextId(),
            x: spot.x - Math.sin(spot.a) * sd * FLANK,
            y: spot.y + Math.cos(spot.a) * sd * FLANK,
            r: towerR,
            cone: true,
            roof: 'slate',
        });
    }

    return add;
}

/** Snaps to the nearest wall; null = no wall around. */
export const gate: Factory = (c, x, y) => {
    let best: (GateSpot & { d: number }) | null = null;

    for (const run of wallLines(c.s)) {
        for (let i = 1; i < run.length; i++) {
            const [ax, ay] = run[i - 1];

            const dx = run[i][0] - ax;

            const dy = run[i][1] - ay;

            const len = Math.hypot(dx, dy);

            if (!len) continue;

            const pad = Math.min(FLANK / len, 0.5);

            const t = clamp(((x - ax) * dx + (y - ay) * dy) / (len * len), pad, 1 - pad);

            const p = { x: ax + dx * t, y: ay + dy * t };

            const d = Math.hypot(p.x - x, p.y - y);

            if (d < (best?.d ?? SNAP_WALL)) best = { ...p, a: Math.atan2(dy, dx) + Math.PI / 2, d };
        }
    }

    return best && addGate(emptyBundle(), { x: best.x, y: best.y, a: best.a }, c.nextId);
};

function crossings(walls: Pt[][], roads: Pt[][]): GateSpot[] {
    const out: GateSpot[] = [];

    for (const w of walls) {
        for (let i = 1; i < w.length; i++) {
            const a = Math.atan2(w[i][1] - w[i - 1][1], w[i][0] - w[i - 1][0]) + Math.PI / 2;

            for (const r of roads) {
                for (let j = 1; j < r.length; j++) {
                    const h = segInt(w[i - 1], w[i], r[j - 1], r[j]);

                    if (h) out.push({ x: h.x, y: h.y, a });
                }
            }
        }
    }

    return out;
}

function commitGate(s: Settlement, add: Bundle): Settlement {
    const utowers = s.utowers.filter((t) => t.castle || t.free || !near(add.ugates, t, GATE_CLEAR));

    return commitBundle(utowers.length === s.utowers.length ? s : { ...s, utowers }, add);
}

/** Commits a placement; wherever its road or wall makes a road cross a wall, a gate appears as an object of its own. */
export function commitPlacement(s: Settlement, add: Bundle, painted?: PaintedShore | null): Settlement {
    if (isLoneGate(add)) return commitGate(s, add);

    const next = commitBundle(s, add);

    if (!add.roads.length && !add.uwalls.length) return next;

    const spots = [
        ...crossings(wallLines(next), add.roads.map((r) => r.pts)),
        ...crossings(add.uwalls.map((w) => w.run), s.roads.map((r) => r.pts)),
    ];

    return spots.reduce((cur, p) => (gateTaken(cur, p) || waterD(cur, p.x, p.y, painted) < 4 ? cur : commitGate(cur, addGate(emptyBundle(), p, tempIds()))), next);
}

/** Drops placed gates (with their towers) whose wall was erased between `prev` and `next`. */
export function dropOrphanGates(prev: Settlement, next: Settlement): Settlement {
    const removed = prev.uwalls.filter((w) => !next.uwalls.includes(w));

    if (!removed.length || !next.ugates.length) return next;

    const lines = wallLines(next);

    const on = (runs: Pt[][], g: { x: number; y: number }) => runs.some((r) => distPoly(r, g.x, g.y) < 3);

    const orphans = next.ugates.filter((g) => on(removed.map((w) => w.run), g) && !on(lines, g));

    if (!orphans.length) return next;

    const groups = new Set(orphans.map((g) => g.g));

    return { ...next, ugates: next.ugates.filter((g) => !orphans.includes(g)), utowers: next.utowers.filter((t) => !t.g || !groups.has(t.g)) };
}
