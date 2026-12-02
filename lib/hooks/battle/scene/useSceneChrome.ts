'use client';

import { useCallback, useRef, useState } from 'react';

import { useCssVarWidth } from '@/lib/hooks/common';
import { EMPTY_SCENE_SLOTS, type SceneSlots } from '@/types/battle-scene';

export function useSceneChrome() {
    const [mapBusy, setMapBusy] = useState(false);

    const [resultSlot, setResultSlot] = useState<HTMLDivElement | null>(null);

    const [slots, setSlots] = useState<SceneSlots>(EMPTY_SCENE_SLOTS);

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
