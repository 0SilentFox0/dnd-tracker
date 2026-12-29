'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';

import './book.css';

const PASSES = 4;

const MIN_ZOOM = 0.2;

/** The last resort: what could not be divided is scaled down, never cut */
export function FitPage({ children }: { children: ReactNode }) {
    const outer = useRef<HTMLDivElement | null>(null);

    const inner = useRef<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        const frame = outer.current;

        const content = inner.current;

        if (!frame || !content) return;

        const fit = () => {
            let zoom = 1;

            content.style.zoom = '';

            for (let pass = 0; pass < PASSES && frame.clientHeight > 0; pass++) {
                const over = Math.max(
                    content.scrollHeight / (frame.clientHeight / zoom),
                    content.scrollWidth / content.clientWidth
                );

                if (!(over > 1.005) || zoom <= MIN_ZOOM) break;

                zoom = Math.max(MIN_ZOOM, zoom / over);
                content.style.zoom = String(zoom);
            }
        };

        fit();

        const observer = new ResizeObserver(fit);

        observer.observe(frame);
        content.addEventListener('load', fit, true);

        return () => {
            observer.disconnect();
            content.removeEventListener('load', fit, true);
        };
    });

    return (
        <div ref={outer} className="book-fit">
            <div ref={inner} className="book-column">
                {children}
            </div>
        </div>
    );
}
