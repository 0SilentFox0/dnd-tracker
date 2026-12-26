'use client';

import { useEffect, useRef } from 'react';

export interface EscapeOptions {
    capture?: boolean;
    /** Defaults to `window` in capture phase, `document` otherwise. */
    target?: 'document' | 'window';
    /** Default true. */
    preventDefault?: boolean;
    /** Ignore presses already handled (`defaultPrevented`). Default true. */
    skipHandled?: boolean;
    /** Shorthand for `preventDefault: false, skipHandled: false`. */
    observe?: boolean;
}

/** Calls `onEscape` on Esc while `active`; `capture` wins over bubble-phase handlers. */
export function useEscape(
    active: boolean,
    onEscape: (e: KeyboardEvent) => void,
    options: boolean | EscapeOptions = false
) {
    const handler = useRef(onEscape);

    useEffect(() => {
        handler.current = onEscape;
    });

    const opts = typeof options === 'boolean' ? { capture: options } : options;

    const capture = opts.capture ?? false;

    const targetName = opts.target ?? (capture ? 'window' : 'document');

    const preventDefault = opts.preventDefault ?? !opts.observe;

    const skipHandled = opts.skipHandled ?? !opts.observe;

    useEffect(() => {
        if (!active) return;

        const onKey = (e: Event) => {
            const ev = e as KeyboardEvent;

            if (ev.key !== 'Escape' || (skipHandled && ev.defaultPrevented))
                return;

            if (preventDefault) ev.preventDefault();

            handler.current(ev);
        };

        const target = targetName === 'window' ? window : document;

        target.addEventListener('keydown', onKey, capture);

        return () => target.removeEventListener('keydown', onKey, capture);
    }, [active, capture, targetName, preventDefault, skipHandled]);
}
