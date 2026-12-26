import { type RefObject, useEffect, useRef } from 'react';

import { isTyping } from '@/lib/utils/common/is-typing';
import { markTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';

interface Args {
    rootRef: RefObject<HTMLElement | null>;
    handle(e: KeyboardEvent): boolean;
}

const OWN_POPUP = '[role=listbox],[role=menu]';

const OTHER_LAYER = '[role=dialog],[role=alertdialog],[data-radix-popper-content-wrapper]';

/** Owns the keyboard while the editor overlay is open: page hotkeys are gated by the open flag, only handled keys are swallowed. */
export function useEditorKeys({ rootRef, handle }: Args) {
    const handleRef = useRef(handle);

    useEffect(() => {
        handleRef.current = handle;
    });

    useEffect(() => {
        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        const release = markTerrainEditorOpen();

        rootRef.current?.focus({ preventScroll: true });

        const inOtherLayer = (target: Element) => {
            const root = rootRef.current;

            const layer = target.closest(OTHER_LAYER);

            return !!layer && layer !== root && !root?.contains(layer);
        };

        const onKey = (e: KeyboardEvent) => {
            const target = e.target;

            if (isTyping(target)) return;

            if (target instanceof Element && (target.closest(OWN_POPUP) || inOtherLayer(target))) return;

            if (handleRef.current(e)) {
                e.preventDefault();
                e.stopPropagation();
            }
        };

        const onFocusIn = (e: FocusEvent) => {
            const root = rootRef.current;

            const target = e.target;

            if (!root || !(target instanceof Element) || root.contains(target)) return;

            if (!target.closest(`${OWN_POPUP},${OTHER_LAYER}`)) root.focus({ preventScroll: true });
        };

        window.addEventListener('keydown', onKey, true);
        document.addEventListener('focusin', onFocusIn);

        return () => {
            window.removeEventListener('keydown', onKey, true);
            document.removeEventListener('focusin', onFocusIn);
            release();

            if (previous?.isConnected) previous.focus({ preventScroll: true });
        };
    }, [rootRef]);
}
