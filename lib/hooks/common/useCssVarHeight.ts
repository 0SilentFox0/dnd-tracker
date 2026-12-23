'use client';

import { type RefObject, useEffect } from 'react';

type Dimension = 'offsetHeight' | 'offsetWidth';

function useCssVarSize(
    anchor: RefObject<HTMLElement | null>,
    name: string,
    dimension: Dimension,
    selector?: string
) {
    useEffect(() => {
        const host = anchor.current?.parentElement;

        const el = selector
            ? document.querySelector<HTMLElement>(selector)
            : anchor.current;

        if (!host || !el) return;

        // offset sizes ignore CSS zoom, and the shell header is zoomed on wide monitors
        const sync = () => {
            const zoom = (el.currentCSSZoom ?? 1) / (host.currentCSSZoom ?? 1);

            host.style.setProperty(name, `${el[dimension] * zoom}px`);
        };

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(el);
        window.addEventListener('resize', sync);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', sync);
            host.style.removeProperty(name);
        };
    }, [anchor, name, dimension, selector]);
}

/** Mirrors an element's height into a CSS variable on the anchor's parent: the anchor itself, or the first element matching `selector`. */
export function useCssVarHeight(
    anchor: RefObject<HTMLElement | null>,
    name: string,
    selector?: string
) {
    useCssVarSize(anchor, name, 'offsetHeight', selector);
}

/** Width counterpart of `useCssVarHeight`. */
export function useCssVarWidth(
    anchor: RefObject<HTMLElement | null>,
    name: string
) {
    useCssVarSize(anchor, name, 'offsetWidth');
}
