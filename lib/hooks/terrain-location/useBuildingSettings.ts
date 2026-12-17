'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ROOF_IDS } from '@/lib/constants/terrain/materials/location';
import { type BuildingDraft, ROTATION_STEP } from '@/lib/utils/terrain/buildings/placement';
import { isTyping } from '@/lib/utils/world/is-typing';

export interface BuildingSettings {
    draft: BuildingDraft;
    snap: boolean;
}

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
            setSettings((s) => ({ ...s, draft: { ...s.draft, r: s.draft.r + dir * ROTATION_STEP } }));

        const onKeyDown = (e: KeyboardEvent) => {
            if (isTyping(e.target)) return;

            if (e.key === 'Alt' && !altHeld) {
                altHeld = true;
                setSettings((s) => ({ ...s, snap: false }));
            } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'w') {
                rotate(1);
            } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'q') {
                rotate(-1);
            }
        };

        const onWheel = (e: WheelEvent) => {
            if (!(e.target instanceof HTMLCanvasElement) || e.deltaY === 0) return;

            e.preventDefault();
            rotate(Math.sign(e.deltaY));
        };

        const onKeyUp = (e: KeyboardEvent) => {
            if (e.key === 'Alt' && altHeld) {
                altHeld = false;
                setSettings((s) => ({ ...s, snap: true }));
            }
        };

        const onBlur = () => {
            if (!altHeld) return;

            altHeld = false;
            setSettings((s) => ({ ...s, snap: true }));
        };

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);
        window.addEventListener('wheel', onWheel, { passive: false });

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', onBlur);
            window.removeEventListener('wheel', onWheel);
        };
    }, [active]);

    return { settings, getSettings, patchDraft, setSnap };
}
