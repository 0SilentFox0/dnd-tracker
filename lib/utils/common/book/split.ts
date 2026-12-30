export interface SplitBlock {
    /** Parts the block may be divided into */
    atoms: number;
    /**
     * Selector of the elements that are the parts inside the whole block (the last `atoms` matches):
     * a long block is measured by them instead of by one copy per prefix.
     */
    rows?: string;
    keepWithNext?: boolean;
    /** Leads into the next block: its end stays with the first part of that one, when both fit a page */
    introduces?: boolean;
    /** Height to spare on a continuation, for parts that do not add up exactly (text) */
    slack?: number;
    /** May be divided to fill the rest of a page, not only when it is higher than one */
    splitInPlace?: boolean;
    /** Fewest parts that may be left for the last piece */
    minTail?: number;
    /** Left out when the blocks up to this one fit one page without it */
    redundantUpTo?: number;
}

export interface Measured {
    gap: number;
    heights: number[];
    /** Block index to its prefix heights */
    prefixes: Record<number, number[]>;
}

export interface Piece {
    block: number;
    from: number;
    to: number;
    /** Stays on the page of the piece after it */
    keep?: true;
}

/**
 * Parts `[from, to)` of a block too high for a page. `prefix[k]` is the measured height of the
 * block with its first k parts only, so `prefix[0]` is what every piece repeats.
 */
export function splitByPrefix(
    prefix: readonly number[],
    opts: { first: number; page: number; slack?: number; minTail?: number }
): { from: number; to: number }[] {
    const { first, page, slack = 0, minTail = 0 } = opts;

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

    const tail = ranges[ranges.length - 1];

    const before = ranges[ranges.length - 2];

    const short = tail ? minTail - (tail.to - tail.from) : 0;

    if (before && short > 0 && before.to - before.from - short >= minTail) {
        before.to -= short;
        tail.from -= short;
    }

    return ranges;
}

// measured heights are fractional, an exact fit must not spill over
const SLACK = 0.5;

/** A part worth leaving on the page instead of moving the whole block */
const SIZEABLE = 1 / 3;

/** An introduction kept with the block after it: the height of its last piece */
interface Intro {
    height: number;
    divided: boolean;
}

/** Height of the headings right before a block, which move to its page with it */
function headingsBefore(
    blocks: readonly SplitBlock[],
    { heights, gap }: Measured,
    index: number,
    intros?: ReadonlyMap<number, Intro>
) {
    let height = 0;

    for (let i = index - 1; i >= 0; i--) {
        const intro = intros?.get(i);

        if (!intro && !blocks[i].keepWithNext) break;

        height += (intro?.height ?? heights[i]) + gap;

        // what stands before a divided block is not on the page of its end
        if (intro?.divided) break;
    }

    return height;
}

/** Above this many parts one copy per prefix costs too much (quadratic) */
const MAX_COPIED_ATOMS = 30;

export const measuredByRows = ({ rows, atoms }: SplitBlock) =>
    !!rows && atoms > MAX_COPIED_ATOMS;

/** The blocks whose parts have to be measured; depends on the whole blocks only */
export function probeBlocks(
    blocks: readonly SplitBlock[],
    measured: Measured,
    page: number
): number[] {
    return blocks.flatMap((block, i) => {
        const height = measured.heights[i];

        const tall =
            height > page - headingsBefore(blocks, measured, i) + SLACK;

        const movable = block.splitInPlace && height > page * SIZEABLE;

        return block.atoms > 1 && (tall || movable) ? [i] : [];
    });
}

/** Fills the pages in order to see where each block falls, and divides those that call for it */
export function splitIntoPieces(
    blocks: readonly SplitBlock[],
    measured: Measured,
    page: number
): Piece[] {
    const { heights, prefixes, gap } = measured;

    const pieces: Piece[] = [];

    /** Height taken on the page being filled */
    let used = 0;

    const place = (height: number, headings: number, follow = 0) => {
        const next = used ? used + gap + height : height;

        used = next + follow > page + SLACK ? headings + height : next;
    };

    const intros = new Map<number, Intro>();

    /** Takes the introduction in if the first part of the next block can stand under it */
    const leadsIn = (self: number, intro: Intro, before: number) => {
        const next = blocks[self + 1];

        if (!blocks[self].introduces || !next) return 0;

        const first =
            prefixes[self + 1]?.length === next.atoms + 1
                ? prefixes[self + 1][1]
                : heights[self + 1];

        if (before + intro.height + gap + first > page + SLACK) return 0;

        intros.set(self, intro);

        return gap + first;
    };

    const redundant = ({ redundantUpTo: last }: SplitBlock, self: number) => {
        if (last === undefined) return false;

        const kept = heights.slice(0, last + 1).filter((_, i) => i !== self);

        return (
            kept.reduce((sum, h) => sum + h + gap, -gap) <= page + SLACK
        );
    };

    blocks.forEach((block, i) => {
        if (redundant(block, i)) return;

        const { atoms, slack = 0, minTail, splitInPlace } = block;

        const headings = headingsBefore(blocks, measured, i, intros);

        const prefix =
            prefixes[i]?.length === atoms + 1 ? prefixes[i] : undefined;

        const room = used ? page - used - gap : page;

        let ranges: { from: number; to: number }[] | undefined;

        if (prefix && heights[i] > room + SLACK) {
            if (splitInPlace && room >= page * SIZEABLE) {
                const filled = splitByPrefix(prefix, {
                    first: room - slack,
                    page,
                    slack,
                });

                const head = prefix[filled[0].to];

                if (head <= room + SLACK && head >= page * SIZEABLE)
                    ranges = filled;
            }

            if (!ranges && heights[i] > page - headings + SLACK)
                ranges = splitByPrefix(prefix, {
                    first: page - headings,
                    page,
                    slack,
                    minTail,
                });
        }

        if (!prefix || !ranges || ranges.length < 2) {
            const follow = leadsIn(
                i,
                { height: heights[i], divided: false },
                headings
            );

            pieces.push({
                block: i,
                from: 0,
                to: atoms,
                ...(follow && { keep: true }),
            });
            place(heights[i], headings, follow);

            return;
        }

        const last = ranges[ranges.length - 1];

        used = prefix[last.to] - prefix[last.from] + prefix[0];
        pieces.push(...ranges.map((range) => ({ block: i, ...range })));

        if (leadsIn(i, { height: used, divided: true }, 0))
            pieces[pieces.length - 1].keep = true;
    });

    return pieces;
}
