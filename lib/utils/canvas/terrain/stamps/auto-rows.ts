import type { StampAtlas } from '@/lib/utils/canvas/terrain/stamps/atlas';
import { type AutoColumns, NO_FLAG } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { type ClearZone, clearZoneOf } from '@/lib/utils/canvas/terrain/stamps/clear';
import { STAMP_STRIDE, writeRow } from '@/lib/utils/canvas/terrain/stamps/instance-row';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

export interface AutoRows {
    /** Hides the carpet under the symbols; only symbols that came or went since the last call are looked at. */
    clearUnder(stamps: readonly TerrainStamp[], scene: TerrainScene): void;
    /** Pictures of the stamps that are not hidden, in the order the scatter made them. */
    names(): Set<string>;
    /** Puts the visible rows and `hand` (sorted by y) into one buffer from the back of the map to its front. */
    merge(hand: readonly { y: number }[], write: (data: Float32Array, row: number, i: number) => void, atlas: StampAtlas, scene: TerrainScene): { data: Float32Array; count: number };
}

/** The first row at or below `y`; the rows go from the back of the map to its front. */
function firstFrom(auto: AutoColumns, y: number): number {
    let [lo, hi] = [0, auto.count];

    while (lo < hi) {
        const mid = (lo + hi) >> 1;

        if (auto.y[mid] < y) lo = mid + 1;
        else hi = mid;
    }

    return lo;
}

/** Which automatic stamps the symbols placed by hand hide. */
function createCover(auto: AutoColumns): { covered: Uint16Array; clearUnder: AutoRows['clearUnder'] } {
    const n = auto.count;

    /** How many symbols lie over the row. */
    const covered = new Uint16Array(n);

    let zones = new Map<TerrainStamp, ClearZone | null>();

    let zonesFor = '';

    function cover({ x, y, r }: ClearZone, by: 1 | -1): void {
        for (let row = firstFrom(auto, y - r); row < n && auto.y[row] <= y + r; row++) {
            if (auto.f[row] !== NO_FLAG && (auto.x[row] - x) ** 2 + (auto.y[row] - y) ** 2 < r * r) covered[row] += by;
        }
    }

    return {
        covered,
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
    };
}

/** The automatic stamps of one scatter as rows of the instance buffer: placing a symbol among thousands of them changes a few. */
export function createAutoRows(auto: AutoColumns): AutoRows {
    const n = auto.count;

    const { covered, clearUnder } = createCover(auto);

    let rows: { data: Float32Array; drawn: Uint8Array; key: string } | null = null;

    function rowsOf(atlas: StampAtlas, size: TerrainScene['size']) {
        const key = [atlas.version, size.w, size.h].join();

        if (rows?.key === key) return rows;

        const [data, drawn] = [new Float32Array(n * STAMP_STRIDE), new Uint8Array(n)];

        const pictures = auto.names.map((name) => atlas.entries.get(name));

        for (let row = 0; row < n; row++) {
            const e = pictures[auto.name[row]];

            if (!e) continue;

            const k = auto.k[row];

            const [w, h] = [auto.size[row * 2], auto.size[row * 2 + 1]];

            const draw = Number.isNaN(k) ? { w, h } : stampDrawSize({ w: e.nw, h: e.nh }, k, size);

            const t = row * 4;

            drawn[row] = 1;
            writeRow(
                data,
                row,
                {
                    x: auto.x[row],
                    y: auto.y[row],
                    ...draw,
                    r: 0,
                    f: auto.f[row] === 1 ? 1 : 0,
                    tint: [auto.tint[t], auto.tint[t + 1], auto.tint[t + 2]],
                    grade: auto.tint[t + 3],
                    hue: 0,
                },
                e,
                atlas.size
            );
        }

        rows = { data, drawn, key };

        return rows;
    }

    return {
        clearUnder,
        names() {
            const first = new Float64Array(auto.names.length).fill(Infinity);

            for (let row = 0; row < n; row++) {
                if (covered[row] === 0 && auto.order[row] < first[auto.name[row]]) first[auto.name[row]] = auto.order[row];
            }

            const seen = auto.names.map((name, i) => ({ name, at: first[i] })).filter(({ at }) => at < Infinity);

            return new Set(seen.sort((a, b) => a.at - b.at).map(({ name }) => name));
        },
        merge(hand, write, atlas, { size }) {
            const { data: own, drawn } = rowsOf(atlas, size);

            const shown = (row: number) => drawn[row] === 1 && covered[row] === 0;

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
                copyTo(firstFrom(auto, y));
                write(data, out++, i);
            });
            copyTo(n);

            return { data, count };
        },
    };
}
