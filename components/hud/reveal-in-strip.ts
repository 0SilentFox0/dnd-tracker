const EDGE = 24;

/** Scrolls a horizontal strip to its item; scrollIntoView would drag the whole page along */
export function revealInStrip(
    strip: HTMLElement | null | undefined,
    item: HTMLElement | null | undefined,
    {
        align = 'nearest',
        behavior = 'auto',
    }: { align?: 'nearest' | 'center'; behavior?: ScrollBehavior } = {}
) {
    if (!strip || !item || strip.scrollWidth <= strip.clientWidth) return;

    const start =
        item.offsetParent === strip
            ? item.offsetLeft
            : item.offsetLeft - strip.offsetLeft;

    const end = start + item.offsetWidth;

    const { scrollLeft: from, clientWidth: width } = strip;

    const nearest =
        end + EDGE > from + width
            ? end + EDGE - width
            : Math.min(from, start - EDGE);

    const left = Math.max(
        0,
        align === 'center' ? (start + end - width) / 2 : nearest
    );

    if (left !== from) strip.scrollTo({ left, behavior });
}
