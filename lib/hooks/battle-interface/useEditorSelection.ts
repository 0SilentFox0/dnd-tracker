'use client';

import { useState } from 'react';

import { useRefusalNotice } from './useRefusalNotice';

/** The selected block and the refusal of the last edit */
export function useEditorSelection<Key extends string>() {
    const [selectedId, setSelected] = useState<Key | null>(null);

    const { notice, say, clear } = useRefusalNotice<Key>();

    const select = (key: Key | null) => {
        if (key !== selectedId) clear();

        setSelected(key);
    };

    return { selectedId, setSelected, select, notice, say, clear };
}
