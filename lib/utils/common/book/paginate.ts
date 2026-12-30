export interface PageRange {
    from: number;
    to: number;
    oversize?: true;
}

// measured heights are fractional, an exact fit must not spill over
const SLACK = 0.5;

/** Splits whole blocks into pages; ranges are `[from, to)` and cover every block in order. */
export function paginate(
    heights: readonly number[],
    page: number,
    opts: { gap?: number; keepWithNext?: ReadonlySet<number> } = {}
): PageRange[] {
    const { gap = 0, keepWithNext } = opts;

    const count = heights.length;

    if (count === 0) return [];

    if (page <= 0) return [{ from: 0, to: count }];

    const limit = page + SLACK;

    const pages: PageRange[] = [];

    let from = 0;

    while (from < count) {
        let to = from;

        let used = 0;

        while (to < count) {
            const next = used + heights[to] + (to > from ? gap : 0);

            if (next > limit) break;

            used = next;
            to++;
        }

        if (to < count) {
            while (to > from && keepWithNext?.has(to - 1)) to--;
        }

        if (to > from) {
            pages.push({ from, to });
        } else {
            // nothing fits, or only headings would: they share a scrolling page with their block
            while (to < count - 1 && keepWithNext?.has(to)) to++;

            to++;
            pages.push({ from, to, oversize: true });
        }

        from = to;
    }

    return pages;
}
