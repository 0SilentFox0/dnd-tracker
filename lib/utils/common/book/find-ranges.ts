/** Ranges over every occurrence of `needle` in the text nodes under `root` */
export function findRanges(root: Node, needle: string): Range[] {
    const lower = needle.toLocaleLowerCase();

    const ranges: Range[] = [];

    const doc = root.ownerDocument ?? (root as Document);

    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node && lower; node = walker.nextNode()) {
        const text = (node.textContent ?? '').toLocaleLowerCase();

        for (
            let at = text.indexOf(lower);
            at >= 0;
            at = text.indexOf(lower, at + lower.length)
        ) {
            const range = doc.createRange();

            range.setStart(node, at);
            range.setEnd(node, at + lower.length);
            ranges.push(range);
        }
    }

    return ranges;
}
