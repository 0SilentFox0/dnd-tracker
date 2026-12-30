'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';

import './book.css';

const PASSES = 4;

const MIN_ZOOM = 0.2;

// fractional and untouched by the 3D turn, unlike clientHeight and the client rect
const heightOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).height);

function fit(frame: HTMLElement, content: HTMLElement) {
    let zoom = 1;

    content.style.zoom = '';

    for (let pass = 0; pass < PASSES && frame.clientHeight > 0; pass++) {
        const over = Math.max(
            (heightOf(content) * zoom) / heightOf(frame),
            content.scrollWidth / content.clientWidth
        );

        if (!(over > 1.001) || zoom <= MIN_ZOOM) break;

        zoom = Math.max(MIN_ZOOM, zoom / over);
        content.style.zoom = String(zoom);
    }
}

/** The last resort: what could not be divided is scaled down, never cut */
export function FitPage({ children }: { children: ReactNode }) {
    const outer = useRef<HTMLDivElement | null>(null);

    const inner = useRef<HTMLDivElement | null>(null);

    // the content may change with any render
    useLayoutEffect(() => {
        if (outer.current && inner.current) fit(outer.current, inner.current);
    });

    useLayoutEffect(() => {
        const frame = outer.current;

        const content = inner.current;

        if (!frame || !content) return;

        const refit = () => fit(frame, content);

        const observer = new ResizeObserver(refit);

        observer.observe(frame);
        content.addEventListener('load', refit, true);

        return () => {
            observer.disconnect();
            content.removeEventListener('load', refit, true);
        };
    }, []);

    return (
        <div ref={outer} className="book-fit">
            <div ref={inner} className="book-column">
                {children}
            </div>
        </div>
    );
}
