/** Case-insensitive occurrences with offsets into `text` itself: lower-casing may change its length */
export function matchesOf(text: string, needle: string): number[][] {
    if (!needle) return [];

    const pattern = new RegExp(
        needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'giu'
    );

    return Array.from(text.matchAll(pattern), (m) => [
        m.index,
        m.index + m[0].length,
    ]);
}

/** Ranges over every occurrence of `needle` in the text nodes under `root` */
export function findRanges(root: Node, needle: string): Range[] {
    const ranges: Range[] = [];

    const doc = root.ownerDocument ?? (root as Document);

    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const [from, to] of matchesOf(node.textContent ?? '', needle)) {
            const range = doc.createRange();

            range.setStart(node, from);
            range.setEnd(node, to);
            ranges.push(range);
        }
    }

    return ranges;
}
