export interface Piece {
    block: number;
    from: number;
    to: number;
}

/**
 * Parts `[from, to)` of a block too high for a page. `prefix[k]` is the measured height of the
 * block with its first k parts only, so `prefix[0]` is what every piece repeats.
 */
export function splitByPrefix(
    prefix: readonly number[],
    opts: { first: number; page: number; slack?: number }
): { from: number; to: number }[] {
    const { first, page, slack = 0 } = opts;

    const count = prefix.length - 1;

    const height = (from: number, to: number) =>
        from === 0 ? prefix[to] : prefix[to] - prefix[from] + prefix[0];

    const ranges: { from: number; to: number }[] = [];

    for (let from = 0; from < count; ) {
        const limit = (from === 0 ? first : page - slack) + 0.5;

        let to = from + 1;

        while (to < count && height(from, to + 1) <= limit) to++;

        ranges.push({ from, to });
        from = to;
    }

    return ranges;
}
