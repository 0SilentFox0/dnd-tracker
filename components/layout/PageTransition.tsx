'use client';

import {
    type ExoticComponent,
    Fragment,
    type ReactNode,
    useEffect,
    useRef,
    ViewTransition,
} from 'react';

import { usePageArriving } from '@/lib/hooks/common';

// stable React (tests) has no ViewTransition; Next's bundled canary does
const Transition: ExoticComponent<{ default?: string; children?: ReactNode }> =
    ViewTransition ?? Fragment;

interface PageTransitionProps {
    children: React.ReactNode;
}

/** Radix Select's hideOthers() sets aria-hidden on this div; with focus still inside, the browser blocks the dropdown, so we strip it while focus is within. */
export function PageTransition({ children }: PageTransitionProps) {
    const ref = useRef<HTMLDivElement>(null);

    const arriving = usePageArriving();

    useEffect(() => {
        const el = ref.current;

        if (!el) return;

        const observer = new MutationObserver(() => {
            const active = document.activeElement;

            if (
                el.getAttribute('aria-hidden') === 'true' &&
                active &&
                el.contains(active)
            ) {
                el.removeAttribute('aria-hidden');
                el.removeAttribute('data-aria-hidden');
            }
        });

        observer.observe(el, {
            attributes: true,
            attributeFilter: ['aria-hidden', 'data-aria-hidden'],
        });

        return () => observer.disconnect();
    }, []);

    return (
        // React animates deferred values and refreshes too, and the page takes no clicks meanwhile
        <Transition default={arriving ? 'page-vt' : 'none'}>
            <div ref={ref} className="page-transition">
                {children}
            </div>
        </Transition>
    );
}
