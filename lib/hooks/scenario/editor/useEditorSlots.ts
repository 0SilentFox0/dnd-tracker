'use client';

import { useState } from 'react';

export type EditorSlotName = 'bar' | 'sections' | 'inspector' | 'banner';

/** Where the editor portals its parts; `null` means that part is not on screen. */
export type EditorSlots = Record<EditorSlotName, HTMLElement | null>;

export const NO_EDITOR_SLOTS: EditorSlots = {
    bar: null,
    sections: null,
    inspector: null,
    banner: null,
};

export function useEditorSlots() {
    const [slots, setSlots] = useState<EditorSlots>(NO_EDITOR_SLOTS);

    // stable callback refs: a new one each render would detach and reattach the slot
    const [attach] = useState(() => {
        const ref = (name: EditorSlotName) => (el: HTMLElement | null) =>
            setSlots((s) => (s[name] === el ? s : { ...s, [name]: el }));

        return {
            bar: ref('bar'),
            sections: ref('sections'),
            inspector: ref('inspector'),
            banner: ref('banner'),
        };
    });

    return { slots, attach };
}
