export type TurnDirection = 'forward' | 'back';

type Snapshot = {
    node: HTMLElement;
    scrolls: { index: number; top: number; left: number }[];
};

const running = new WeakMap<HTMLElement, () => void>();

const pagesOf = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>(':scope > [data-book-page]'),
];

// cloneNode drops canvas pixels
function stamp(source: HTMLElement): HTMLElement {
    const copy = source.cloneNode(true) as HTMLElement;

    const canvases = source.querySelectorAll('canvas');

    copy.querySelectorAll('canvas').forEach((canvas, i) => {
        const from = canvases[i];

        if (from.width && from.height)
            canvas.getContext('2d')?.drawImage(from, 0, 0);
    });

    return copy;
}

function copyOf(page: HTMLElement): Snapshot {
    const scrolls = [...page.querySelectorAll<HTMLElement>('*')].flatMap(
        (el, index) =>
            el.scrollTop || el.scrollLeft
                ? [{ index, top: el.scrollTop, left: el.scrollLeft }]
                : []
    );

    const node = stamp(page);

    for (const el of [node, ...node.querySelectorAll('*')])
        for (const name of ['id', 'name', 'autofocus'])
            el.removeAttribute(name);

    // a lazy or async image would blink on the first frame of the turn
    for (const img of node.querySelectorAll('img')) {
        img.loading = 'eager';
        img.decoding = 'sync';
    }

    return { node, scrolls };
}

function element(className: string, data: Record<string, string> = {}) {
    const el = document.createElement('div');

    el.className = className;
    Object.assign(el.dataset, data);

    return el;
}

function face(
    side: 'front' | 'back',
    page: Snapshot | null,
    offset: number,
    width: number
) {
    const el = element('book-face', { side });

    if (!page) return el;

    const copy = stamp(page.node);

    Object.assign(copy.style, {
        position: 'absolute',
        top: '0',
        left: `${-offset}px`,
        width: `${width}px`,
        height: '100%',
        margin: '0',
    });
    el.append(copy);

    return el;
}

const shade = (i: number, strips: number) =>
    String(Math.round((0.04 + 0.3 * (1 - i / strips) ** 2) * 1000) / 1000);

function sheet(opts: {
    front: Snapshot | null;
    back: Snapshot | null;
    strips: number;
    width: number;
    direction: TurnDirection;
    single: boolean;
}) {
    const { front, back, strips, width, direction, single } = opts;

    const w = width / strips;

    let inner: HTMLElement | null = null;

    for (let i = strips - 1; i >= 0; i--) {
        const strip = element('book-strip', { direction });

        const faces = [
            face('front', front, i * w, width),
            face('back', back, width - (i + 1) * w, width),
        ];

        for (const el of faces) {
            el.style.setProperty('--shade-near', shade(i, strips));
            el.style.setProperty('--shade-far', shade(i + 1, strips));
        }

        strip.append(...faces);

        if (inner) strip.append(inner);

        inner = strip;
    }

    const root = inner!;

    root.dataset.root = '';

    if (single) root.dataset.single = '';

    return root;
}

/** Restores what a detached copy cannot hold. */
function applyScrolls(overlay: HTMLElement, pages: (Snapshot | null)[]) {
    const scrolled = pages.filter((page) => page?.scrolls.length) as Snapshot[];

    if (!scrolled.length) return;

    for (const copy of overlay.querySelectorAll<HTMLElement>(
        '[data-book-page]'
    )) {
        const source = scrolled.find(
            (page) => page.node.dataset.bookPage === copy.dataset.bookPage
        );

        if (!source) continue;

        const all = copy.querySelectorAll<HTMLElement>('*');

        for (const { index, top, left } of source.scrolls) {
            const el = all[index];

            if (!el) continue;

            el.scrollTop = top;
            el.scrollLeft = left;
        }
    }
}

export function finishTurn(root: HTMLElement): void {
    running.get(root)?.();
}

export function turnPage(
    root: HTMLElement,
    opts: {
        direction: TurnDirection;
        ms: number;
        strips: number;
        commit: () => void;
    }
): void {
    const { direction, ms, strips, commit } = opts;

    finishTurn(root);

    const old = pagesOf(root).map(copyOf);

    commit();

    const overlay = root.querySelector<HTMLElement>(
        ':scope > [data-book-overlay]'
    );

    const live = pagesOf(root);

    const now = live.map(copyOf);

    if (!overlay || !old.length || !now.length) return;

    const forward = direction === 'forward';

    const single = now.length === 1;

    const [front, back] = forward
        ? [old[old.length - 1], now.length > 1 ? now[0] : null]
        : [now[now.length - 1], old.length > 1 ? old[0] : null];

    // the page the sheet has not reached yet still shows the old text
    const resting =
        old.length > 1 ? (forward ? old[0] : old[1]) : forward ? null : old[0];

    const nodes: HTMLElement[] = [];

    if (resting) {
        const page = stamp(resting.node);

        page.classList.add('book-resting');
        page.dataset.at = forward || single ? 'left' : 'right';
        nodes.push(page);
    }

    for (const at of single ? ['single'] : ['left', 'right'])
        nodes.push(element('book-cast', { at, direction }));

    const pageWidth = live[live.length - 1].offsetWidth;

    const turning = sheet({
        front,
        back,
        strips,
        width: pageWidth,
        direction,
        single,
    });

    nodes.push(turning);

    overlay.style.setProperty('--turn-ms', `${ms}ms`);
    overlay.style.setProperty('--strip-w', `${pageWidth / strips}px`);
    overlay.style.setProperty('--bend', forward ? '15deg' : '-15deg');
    overlay.replaceChildren(...nodes);
    applyScrolls(overlay, [front, back, resting]);

    const width = root.offsetWidth;

    // height is free to follow the content, only a new width breaks the strips
    const observer =
        typeof ResizeObserver === 'undefined'
            ? null
            : new ResizeObserver(() => {
                  if (root.offsetWidth !== width) finishTurn(root);
              });

    const onEnd = (event: Event) => {
        if (event.target === turning) finishTurn(root);
    };

    const timer = setTimeout(() => finishTurn(root), ms + 100);

    running.set(root, () => {
        clearTimeout(timer);
        observer?.disconnect();
        overlay.removeEventListener('animationend', onEnd);
        overlay.replaceChildren();
        running.delete(root);
    });

    overlay.addEventListener('animationend', onEnd);
    observer?.observe(root);
}
