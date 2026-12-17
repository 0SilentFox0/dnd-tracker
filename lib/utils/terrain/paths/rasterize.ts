import { type DirtyRect, paintDab } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
import type { TerrainPath } from '@/types/terrain';

const SEGMENTS = 8;

const TAPER_MIN = 0.3;

const union = (a: DirtyRect | null, b: DirtyRect | null): DirtyRect | null =>
    !a
        ? b
        : !b
          ? a
          : {
                x0: Math.min(a.x0, b.x0),
                y0: Math.min(a.y0, b.y0),
                x1: Math.max(a.x1, b.x1),
                y1: Math.max(a.y1, b.y1),
            };

/** Path points and `w` are in mask pixels; width grows from source to mouth when `taper`. */
export function rasterizePath(
    set: MaskSet,
    materialIndex: number,
    path: Pick<TerrainPath, 'pts' | 'w'>,
    opts: { taper?: boolean } = {}
): DirtyRect | null {
    const line = catmullRom(path.pts, SEGMENTS);

    if (line.length < 2) return null;

    const lengths = [0];

    for (let i = 1; i < line.length; i++) {
        lengths.push(
            lengths[i - 1] +
                Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
        );
    }

    const total = lengths[lengths.length - 1] || 1;

    const radiusAt = (len: number) =>
        (path.w / 2) * (opts.taper ? TAPER_MIN + (1 - TAPER_MIN) * (len / total) : 1);

    let rect: DirtyRect | null = null;

    for (let i = 1; i < line.length; i++) {
        const [x0, y0] = line[i - 1];

        const [x1, y1] = line[i];

        const r0 = radiusAt(lengths[i - 1]);

        const r1 = radiusAt(lengths[i]);

        const steps = Math.max(
            1,
            Math.ceil((lengths[i] - lengths[i - 1]) / Math.max(Math.min(r0, r1) * 0.5, 0.5))
        );

        for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
            const f = s / steps;

            rect = union(
                rect,
                paintDab(
                    set,
                    materialIndex,
                    {
                        x: x0 + (x1 - x0) * f,
                        y: y0 + (y1 - y0) * f,
                        radius: r0 + (r1 - r0) * f,
                        softness: 0.3,
                        strength: 1,
                    },
                    'paint'
                )
            );
        }
    }

    return rect;
}
