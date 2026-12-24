import { STAMP_STRIDE, writeRow } from '@/lib/utils/canvas/terrain/instance-row';
import type { StampAtlas } from '@/lib/utils/canvas/terrain/stamp-atlas';
import { type ClearZone, clearZoneOf } from '@/lib/utils/canvas/terrain/stamp-clear';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

const NO_TINT = [0, 0, 0] as const;

export interface AutoStampEntry {
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    /** Catalog scale (like `TerrainStamp.s`): the size follows the image, `w`/`h` are ignored. */
    k?: number;
    /** Mirrored flag of a carpet stamp. */
    f?: 0 | 1;
    /** Ground colour and grading strength (0 = none) of a painted stamp. */
    tint?: [number, number, number];
    grade?: number;
}

export interface AutoRows {
    /** Hides the carpet under the symbols; only symbols that came or went since the last call are looked at. */
    clearUnder(stamps: readonly TerrainStamp[], scene: TerrainScene): void;
    /** Pictures of the stamps that are not hidden, in the order the stamps were given. */
    names(): Set<string>;
    /** Puts the visible rows and `hand` (sorted by y) into one buffer from the back of the map to its front. */
    merge(hand: readonly { y: number }[], write: (data: Float32Array, row: number, i: number) => void, atlas: StampAtlas, scene: TerrainScene): { data: Float32Array; count: number };
}

/** The automatic stamps of one scatter as rows sorted once: placing a symbol among thousands of them changes a few. */
export function createAutoRows(auto: readonly AutoStampEntry[]): AutoRows {
    const n = auto.length;

    /** Row -> place in `auto`. */
    const order = Uint32Array.from(auto, (_, i) => i).sort((a, b) => auto[a].y - auto[b].y || a - b);

    const ys = Float64Array.from(order, (i) => auto[i].y);

    /** By the place in `auto`: how many symbols lie over the stamp. */
    const covered = new Uint16Array(n);

    let zones = new Map<TerrainStamp, ClearZone | null>();

    let zonesFor = '';

    let rows: { data: Float32Array; drawn: Uint8Array; key: string } | null = null;

    const firstFrom = (y: number): number => {
        let [lo, hi] = [0, n];

        while (lo < hi) {
            const mid = (lo + hi) >> 1;

            if (ys[mid] < y) lo = mid + 1;
            else hi = mid;
        }

        return lo;
    };

    function cover({ x, y, r }: ClearZone, by: 1 | -1): void {
        for (let row = firstFrom(y - r); row < n && ys[row] <= y + r; row++) {
            const a = auto[order[row]];

            if (a.f !== undefined && (a.x - x) ** 2 + (a.y - y) ** 2 < r * r) covered[order[row]] += by;
        }
    }

    function rowsOf(atlas: StampAtlas, size: TerrainScene['size']) {
        const key = [atlas.version, size.w, size.h].join();

        if (rows?.key === key) return rows;

        const [data, drawn] = [new Float32Array(n * STAMP_STRIDE), new Uint8Array(n)];

        for (let row = 0; row < n; row++) {
            const a = auto[order[row]];

            const e = atlas.entries.get(a.name);

            if (!e) continue;

            const { w, h } = a.k === undefined ? a : stampDrawSize({ w: e.nw, h: e.nh }, a.k, size);

            drawn[row] = 1;
            writeRow(data, row, { x: a.x, y: a.y, w, h, r: 0, f: a.f ?? 0, tint: a.tint ?? NO_TINT, grade: a.tint ? (a.grade ?? 1) : 0, hue: 0 }, e, atlas.size);
        }

        rows = { data, drawn, key };

        return rows;
    }

    return {
        clearUnder(stamps, { style, size }) {
            const key = [style, size.w, size.h].join();

            if (key !== zonesFor) {
                zonesFor = key;
                zones = new Map();
                covered.fill(0);
            }

            for (const stamp of stamps) {
                if (zones.has(stamp)) continue;

                const zone = clearZoneOf(stamp, style, size);

                zones.set(stamp, zone);

                if (zone) cover(zone, 1);
            }

            const now = new Set(stamps);

            if (zones.size === now.size) return;

            for (const [stamp, zone] of zones) {
                if (now.has(stamp)) continue;

                zones.delete(stamp);

                if (zone) cover(zone, -1);
            }
        },
        names() {
            const out = new Set<string>();

            for (let i = 0; i < n; i++) if (covered[i] === 0) out.add(auto[i].name);

            return out;
        },
        merge(hand, write, atlas, { size }) {
            const { data: own, drawn } = rowsOf(atlas, size);

            const shown = (row: number) => drawn[row] === 1 && covered[order[row]] === 0;

            let count = hand.length;

            for (let row = 0; row < n; row++) if (shown(row)) count++;

            const data = new Float32Array(count * STAMP_STRIDE);

            let out = 0;

            let from = 0;

            /** Copies the visible rows before `end`, a run of neighbours at a time. */
            const copyTo = (end: number): void => {
                while (from < end) {
                    if (!shown(from)) {
                        from++;
                        continue;
                    }

                    let next = from + 1;

                    while (next < end && shown(next)) next++;

                    data.set(own.subarray(from * STAMP_STRIDE, next * STAMP_STRIDE), out * STAMP_STRIDE);
                    out += next - from;
                    from = next;
                }
            };

            hand.forEach(({ y }, i) => {
                // at the same height the stamp placed by hand goes first
                copyTo(firstFrom(y));
                write(data, out++, i);
            });
            copyTo(n);

            return { data, count };
        },
    };
}
