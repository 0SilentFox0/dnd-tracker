'use client';

import { useState } from 'react';

import { useRefusalNotice } from './useRefusalNotice';

/** The selected block and the refusal of the last edit */
export function useEditorSelection<Key extends string>() {
    /** as chosen; the editor drops it while the block is not on its screen */
    const [picked, setSelected] = useState<Key | null>(null);

    const { notice, say, clear } = useRefusalNotice<Key>();

    const select = (key: Key | null) => {
        if (key !== picked) {
            // a typed number commits on blur, and its field leaves with the selection
            const active = document.activeElement;

            if (active instanceof HTMLInputElement) active.blur();

            clear();
        }

        setSelected(key);
    };

    return { picked, setSelected, select, notice, say, clear };
}
