'use client';

import { useCallback, useRef, useState } from 'react';

import { useCssVarWidth } from '@/lib/hooks/common';

type DockSlots = { dock: HTMLElement | null };

const EMPTY_SLOTS: DockSlots = { dock: null };

export function useSceneChrome() {
    const [mapBusy, setMapBusy] = useState(false);

    const [resultSlot, setResultSlot] = useState<HTMLDivElement | null>(null);

    const [slots, setSlots] = useState<DockSlots>(EMPTY_SLOTS);

    const bindDock = useCallback((el: HTMLDivElement | null) => {
        setSlots((prev) => (prev.dock === el ? prev : { dock: el }));

        if (!el) return;

        return () =>
            setSlots((prev) => (prev.dock === el ? { dock: null } : prev));
    }, []);

    const topButtonsRef = useRef<HTMLDivElement>(null);

    // map camera controls sit left of the top-right buttons
    useCssVarWidth(topButtonsRef, '--hud-top-w');

    return {
        mapBusy,
        setMapBusy,
        resultSlot,
        setResultSlot,
        slots,
        bindDock,
        topButtonsRef,
    };
}
