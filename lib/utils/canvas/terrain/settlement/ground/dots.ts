import type { Box } from '@/lib/utils/canvas/terrain/settlement/style';
import { memoLast } from '@/lib/utils/common/memo-last';
import type { Pt } from '@/types/maps/terrain';

/** Small things strewn over the ground, `size` numbers each; the first two say where. The parts of a map share them, so nobody writes to them. */
export interface Dots {
    size: number;
    data: Float64Array;
}

/** `next` writes the numbers of one dot, or leaves it out by returning false. */
export function strew(count: number, size: number, next: (data: Float64Array, at: number) => boolean | void): Dots {
    const data = new Float64Array(Math.ceil(count) * size);

    let at = 0;

    for (let i = 0; i < count; i++) if (next(data, at) !== false) at += size;

    return { size, data: data.slice(0, at) };
}

/** Draws the dots that can be seen in `area`, `reach` su around each, in their order. */
export function eachDot({ size, data }: Dots, area: Box | undefined, reach: number, draw: (at: number, x: number, y: number) => void): void {
    const [x0, y0, x1, y1] = area ? [area[0] - reach, area[1] - reach, area[2] + reach, area[3] + reach] : [-Infinity, -Infinity, Infinity, Infinity];

    for (let i = 0; i < data.length; i += size) {
        const x = data[i];

        const y = data[i + 1];

        if (x > x0 && x < x1 && y > y0 && y < y1) draw(i, x, y);
    }
}

/** Dots that are kept as long as the polygon they lie in. */
export function dotsPerPoly(make: (seedKey: string, poly: Pt[]) => Dots): (seedKey: string, poly: Pt[]) => Dots {
    const known = new WeakMap<Pt[], (seedKey: string) => Dots>();

    return (seedKey, poly) => {
        let dots = known.get(poly);

        if (!dots) {
            dots = memoLast((key: string) => make(key, poly));
            known.set(poly, dots);
        }

        return dots(seedKey);
    };
}
