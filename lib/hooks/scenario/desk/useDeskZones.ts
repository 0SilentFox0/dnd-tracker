'use client';

import { useState } from 'react';

import { useContextRail } from './useContextRail';
import type { DeskLayout } from './useDeskLayout';

export type RightSheet = 'context' | 'entities' | 'summary';

type Ai = { close: () => void; openPanel: (showPending: boolean) => void };

/** Which side zones and sheets are up; at most one right sheet (the AI panel included). */
export function useDeskZones(
    layout: DeskLayout,
    {
        hasContext,
        editing,
        ai,
    }: { hasContext: boolean; editing: boolean; ai: Ai }
) {
    const [focus, setFocus] = useState(false);

    const [scenesOpen, setScenesOpen] = useState(false);

    const [right, setRight] = useState<RightSheet | null>(null);

    const [railHidden, setRailHidden] = useContextRail();

    // read-mode sheets: masked while editing, they would come back afterwards
    if (editing && (right === 'entities' || right === 'summary'))
        setRight(null);

    const drawer = layout.contextInDrawer;

    const usable = !focus && hasContext;

    const openRight = (name: RightSheet) => {
        ai.close();
        setRight(name);
    };

    const closeRight = (name: RightSheet) =>
        setRight((open) => (open === name ? null : open));

    const sheetOpen = usable && drawer && right === 'context';

    const mounted = hasContext && (drawer || !railHidden);

    return {
        focus,
        toggleFocus: () => {
            setScenesOpen(false);
            setRight(null);
            setFocus((f) => !f);
        },
        scenes: {
            open: scenesOpen && !focus && layout.scenesInDrawer,
            setOpen: setScenesOpen,
            show:
                !focus && layout.scenesInDrawer
                    ? () => setScenesOpen(true)
                    : undefined,
            toggle:
                !focus && layout.scenesInDrawer
                    ? () => setScenesOpen((o) => !o)
                    : undefined,
        },
        context: {
            mounted,
            // the panel is really on screen, so its data may be requested
            shown: layout.measured && !focus && mounted && (!drawer || sheetOpen),
            sheet: {
                open: sheetOpen,
                onOpenChange: (open: boolean) =>
                    open ? openRight('context') : closeRight('context'),
            },
            toggle: usable
                ? () => {
                      if (!drawer) setRailHidden(!railHidden);
                      else if (sheetOpen) closeRight('context');
                      else openRight('context');
                  }
                : undefined,
            show:
                usable && (drawer || railHidden)
                    ? () =>
                          drawer ? openRight('context') : setRailHidden(false)
                    : undefined,
        },
        right: {
            sheet: right,
            open: openRight,
            close: closeRight,
            openAi: (showPending: boolean) => {
                setRight(null);
                ai.openPanel(showPending);
            },
        },
    };
}
