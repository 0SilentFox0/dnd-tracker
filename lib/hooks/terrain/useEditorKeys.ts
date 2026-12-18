import { type RefObject, useEffect, useRef } from 'react';

import { isTyping } from '@/lib/utils/world/is-typing';

interface Args {
    rootRef: RefObject<HTMLElement | null>;
    handle(e: KeyboardEvent): boolean;
}

/** Owns the keyboard while the editor overlay is open: page hotkeys never see keys, typing and portal'd popups still work. */
export function useEditorKeys({ rootRef, handle }: Args) {
    const handleRef = useRef(handle);

    useEffect(() => {
        handleRef.current = handle;
    });

    useEffect(() => {
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        rootRef.current?.focus({ preventScroll: true });

        const onKey = (e: KeyboardEvent) => {
            const target = e.target;

            if (isTyping(target)) return;

            if (target instanceof Element) {
                if (target.closest('[role=listbox],[role=menu]')) return;

                const root = rootRef.current;

                if (root && target !== document.body && !root.contains(target)) return;
            }

            handleRef.current(e);
            e.stopPropagation();
        };

        window.addEventListener('keydown', onKey, true);

        return () => {
            window.removeEventListener('keydown', onKey, true);

            if (previous?.isConnected) previous.focus({ preventScroll: true });
        };
    }, [rootRef]);
}
