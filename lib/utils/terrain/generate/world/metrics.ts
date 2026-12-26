import { WORLD_CHANNELS, worldSlot } from '@/lib/constants/terrain/world-channels';
import { WORLD_STAMP_TYPES } from '@/lib/utils/terrain/generate/world/stamps';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

// land, forest, mount and the six ground channels; effects and water are not generated
const METRIC_CHANNELS = WORLD_CHANNELS.slice(0, 9);

const norm = (v: number, max: number) => Math.min(1, v / max);

export function structuralMetrics(scene: TerrainScene, masks: MaskSet): number[] {
    const stride = 4;

    const gw = Math.floor(masks.w / stride);

    const gh = Math.floor(masks.h / stride);

    const fractions = new Array<number>(METRIC_CHANNELS.length).fill(0);

    const land = new Uint8Array(gw * gh);

    const slots = METRIC_CHANNELS.map(worldSlot);

    for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
            const px = gy * stride * masks.w + gx * stride;

            slots.forEach((s, i) => {
                if (masks.data[s.mask][px * 4 + s.channel] >= 128) fractions[i]++;
            });

            land[gy * gw + gx] = masks.data[0][px * 4] >= 128 ? 1 : 0;
        }
    }

    const cells = gw * gh;

    let coast = 0;

    let landCells = 0;

    let components = 0;

    const seen = new Uint8Array(cells);

    for (let i = 0; i < cells; i++) {
        if (!land[i]) continue;

        landCells++;

        const x = i % gw;

        const y = (i - x) / gw;

        if (
            [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
                const nx = x + dx;

                const ny = y + dy;

                return nx >= 0 && ny >= 0 && nx < gw && ny < gh && !land[ny * gw + nx];
            })
        ) {
            coast++;
        }

        if (seen[i]) continue;

        let area = 0;

        const stack = [i];

        seen[i] = 1;

        while (stack.length > 0) {
            const c = stack.pop() as number;

            const cx = c % gw;

            const cy = (c - cx) / gw;

            area++;

            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = cx + dx;

                const ny = cy + dy;

                const ni = ny * gw + nx;

                if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && land[ni] && !seen[ni]) {
                    seen[ni] = 1;
                    stack.push(ni);
                }
            }
        }

        if (area >= 4) components++;
    }

    const rivers = scene.paths.filter((path) => path.kind === 'river');

    const length = rivers.reduce(
        (sum, r) => sum + r.pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - r.pts[i][0], q[1] - r.pts[i][1]), 0),
        0
    );

    return [
        ...fractions.map((f) => f / cells),
        ...WORLD_STAMP_TYPES.map((t) => norm(scene.stamps.filter((s) => s.t === t).length, 600)),
        norm(rivers.length, 30),
        norm(length, (scene.size.w + scene.size.h) * 3),
        norm(components, 8),
        landCells > 0 ? coast / landCells : 0,
    ];
}

export interface LandmassStats {
    count: number;
    sizes: number[];
    total: number;
}

export function landmassStats(masks: MaskSet, minFraction = 0.002): LandmassStats {
    const stride = 2;

    const gw = Math.floor(masks.w / stride);

    const gh = Math.floor(masks.h / stride);

    const slot = worldSlot('land');

    const land = new Uint8Array(gw * gh);

    let total = 0;

    for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
            if (masks.data[slot.mask][(gy * stride * masks.w + gx * stride) * 4 + slot.channel] >= 128) {
                land[gy * gw + gx] = 1;
                total++;
            }
        }
    }

    const cells = gw * gh;

    if (cells === 0) return { count: 0, sizes: [], total: 0 };

    const seen = new Uint8Array(cells);

    const sizes: number[] = [];

    for (let i = 0; i < cells; i++) {
        if (!land[i] || seen[i]) continue;

        let area = 0;

        const stack = [i];

        seen[i] = 1;

        while (stack.length > 0) {
            const c = stack.pop() as number;

            const cx = c % gw;

            area++;

            const next = [cx > 0 ? c - 1 : -1, cx < gw - 1 ? c + 1 : -1, c - gw, c + gw];

            for (const n of next) {
                if (n >= 0 && n < cells && land[n] && !seen[n]) {
                    seen[n] = 1;
                    stack.push(n);
                }
            }
        }

        if (area / cells >= minFraction) sizes.push(area / cells);
    }

    sizes.sort((a, b) => b - a);

    return { count: sizes.length, sizes, total: total / cells };
}
