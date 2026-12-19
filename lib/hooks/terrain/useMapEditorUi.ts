'use client';

import { useCallback } from 'react';

import { createStorageFlag, useMediaQuery, useStorageValue } from '@/lib/hooks/common';

const STYLE_PANEL_WIDE_QUERY = '(min-width: 1280px)';

const stylePanelStore = createStorageFlag('terrain-style-panel', false);

/** Open state of the style panel (remembered) and whether it fits beside the canvas or must be a sheet. */
export function useMapEditorUi() {
    const styleOpen = useStorageValue(stylePanelStore, false);

    const wide = useMediaQuery(STYLE_PANEL_WIDE_QUERY);

    const setStyleOpen = useCallback((open: boolean) => stylePanelStore.set(open), []);

    const toggleStyle = useCallback(() => stylePanelStore.set(!stylePanelStore.get()), []);

    return { styleOpen, wide, setStyleOpen, toggleStyle };
}
