'use client';

import { type RefObject, useCallback, useEffect, useState } from 'react';

import { useEscape } from '@/lib/hooks/common';

const PORTALS =
    '[data-radix-popper-content-wrapper],[role="dialog"],[role="menu"],[role="listbox"]';

// the card moves aside while a flyout is open: closing on its pointerdown would slide it from under the click
const SETTINGS_CARD = '[data-slot="brush-settings-card"]';

export function usePaletteFlyout<T extends string>(
    root: RefObject<HTMLElement | null>
) {
    const [open, setOpen] = useState<T | null>(null);

    const toggle = useCallback(
        (id: T) => setOpen((current) => (current === id ? null : id)),
        []
    );

    const close = useCallback(() => setOpen(null), []);

    // always on so it runs before the HUD's handler; tools observe Esc, so it must stop the event
    useEscape(
        true,
        (e) => {
            if (open === null || (e.target as Element | null)?.closest?.(PORTALS))
                return;

            e.preventDefault();
            e.stopImmediatePropagation();
            setOpen(null);
        },
        { capture: true, observe: true }
    );

    const isOpen = open !== null;

    useEffect(() => {
        if (!isOpen) return;

        const onDown = (e: PointerEvent) => {
            const target = e.target as Element | null;

            if (
                root.current?.contains(target) ||
                target?.closest(`${PORTALS},${SETTINGS_CARD}`)
            )
                return;

            setOpen(null);
        };

        document.addEventListener('pointerdown', onDown);

        return () => document.removeEventListener('pointerdown', onDown);
    }, [isOpen, root]);

    return { open, toggle, close };
}
