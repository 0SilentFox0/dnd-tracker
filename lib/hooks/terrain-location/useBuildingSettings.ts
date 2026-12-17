'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ROOF_IDS } from '@/lib/constants/terrain/materials/location';
import type { BuildingDraft } from '@/lib/utils/terrain/buildings/placement';

export interface BuildingSettings {
    draft: BuildingDraft;
    snap: boolean;
}

const ROTATE_STEP = Math.PI / 12;

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export const INITIAL_BUILDING_SETTINGS: BuildingSettings = {
    draft: { shape: 'rect', roof: ROOF_IDS[0], r: 0, kind: 'house', floors: 1 },
    snap: true,
};

export function useBuildingSettings(active: boolean) {
    const [settings, setSettings] = useState(INITIAL_BUILDING_SETTINGS);

    const ref = useRef(settings);

    useEffect(() => {
        ref.current = settings;
    }, [settings]);

    const getSettings = useCallback(() => ref.current, []);

    const patchDraft = useCallback((patch: Partial<BuildingDraft>) => {
        setSettings((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
    }, []);

    const setSnap = useCallback((snap: boolean) => setSettings((s) => ({ ...s, snap })), []);

    useEffect(() => {
        if (!active) return;

        let altHeld = false;

        const rotate = (dir: number) =>
            setSettings((s) => ({ ...s, draft: { ...s.draft, r: s.draft.r + dir * ROTATE_STEP } }));

        const onKeyDown = (e: KeyboardEvent) => {
            if (isTyping(e.target)) return;

            if (e.key === 'Alt' && !altHeld) {
                altHeld = true;
                setSettings((s) => ({ ...s, snap: false }));
            } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
                rotate(e.shiftKey ? -1 : 1);
            }
        };

        const onKeyUp = (e: KeyboardEvent) => {
            if (e.key === 'Alt' && altHeld) {
                altHeld = false;
                setSettings((s) => ({ ...s, snap: true }));
            }
        };

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [active]);

    return { settings, getSettings, patchDraft, setSnap };
}
