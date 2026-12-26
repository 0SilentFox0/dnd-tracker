'use client';

import { useCallback, useEffect } from 'react';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { isTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';
import { isTyping } from '@/lib/utils/world/is-typing';

export type HudBlockKey =
    | 'hero'
    | 'dock'
    | 'initiative'
    | 'tools'
    | 'palette'
    | 'dm'
    | 'call';

interface HudVisibility {
    all: boolean;
    collapsed: Partial<Record<HudBlockKey, boolean>>;
}

const EMPTY: HudVisibility = { all: false, collapsed: {} };

const store = createStorageValue<HudVisibility>(
    'battle-hud-visibility',
    EMPTY,
    {
        parse: (raw) => {
            const parsed: unknown = raw ? JSON.parse(raw) : null;

            if (!isRecord(parsed)) return EMPTY;

            const p = parsed as Partial<HudVisibility>;

            return {
                all: p.all === true,
                collapsed: isRecord(p.collapsed) ? p.collapsed : {},
            };
        },
        serialize: JSON.stringify,
    }
);

export function toggleHudBlock(key: HudBlockKey) {
    const state = store.get();

    store.set({
        ...state,
        collapsed: { ...state.collapsed, [key]: !state.collapsed[key] },
    });
}

export function toggleHudAll() {
    const state = store.get();

    store.set({ ...state, all: !state.all });
}

/** Test isolation: the store is module-level and survives between tests in a shared worker. */
export const resetHudVisibility = () => store.set(EMPTY);

export const getHudVisibility = (): HudVisibility => store.get();

const useHudState = () => useStorageValue(store, EMPTY);

export function useHudBlock(key: HudBlockKey, ignoreAll = false) {
    const s = useHudState();

    const collapsed = !!s.collapsed[key];

    const allHidden = s.all && !ignoreAll;

    const toggle = useCallback(() => toggleHudBlock(key), [key]);

    return { collapsed, hidden: collapsed || allHidden, allHidden, toggle };
}

export const useHudAllHidden = () => useHudState().all;

export function useHudHotkey() {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.code !== 'KeyH' || e.repeat) return;

            if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented)
                return;

            if (isTyping(e.target) || isTerrainEditorOpen()) return;

            if (
                e.target instanceof Element &&
                e.target.closest('[role="dialog"],[role="alertdialog"]')
            )
                return;

            toggleHudAll();
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);
}
