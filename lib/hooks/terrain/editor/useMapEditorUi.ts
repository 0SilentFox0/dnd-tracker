'use client';

import { useCallback, useState } from 'react';

import { createStorageFlag, useMediaQuery, useStorageValue } from '@/lib/hooks/common';

const STYLE_PANEL_WIDE_QUERY = '(min-width: 1280px)';

const TOOL_PANEL_INLINE_QUERY = '(min-width: 1024px)';

const TABLET_QUERY = '(min-width: 640px)';

export type EditorLayout = 'wide' | 'desktop' | 'tablet' | 'phone';

const stylePanelStore = createStorageFlag('terrain-style-panel', false);

/** Open state of the style panel (remembered) and whether it fits beside the canvas or must be a sheet. */
export function useMapEditorUi() {
    const styleOpen = useStorageValue(stylePanelStore, false);

    const wide = useMediaQuery(STYLE_PANEL_WIDE_QUERY);

    const inline = useMediaQuery(TOOL_PANEL_INLINE_QUERY);

    const tablet = useMediaQuery(TABLET_QUERY);

    const layout: EditorLayout = wide ? 'wide' : inline ? 'desktop' : tablet ? 'tablet' : 'phone';

    const [toolsOpen, setToolsOpen] = useState(false);

    const setStyleOpen = useCallback((open: boolean) => stylePanelStore.set(open), []);

    const toggleStyle = useCallback(() => stylePanelStore.set(!stylePanelStore.get()), []);

    return { styleOpen, wide, layout, toolsOpen, setToolsOpen, setStyleOpen, toggleStyle };
}
