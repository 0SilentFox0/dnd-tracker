'use client';

import { useEffect, useSyncExternalStore } from 'react';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { isTyping } from '@/lib/utils/world/is-typing';

export interface BuildingSelection {
    get(): string | null;
    set(id: string | null): void;
    subscribe(listener: () => void): () => void;
}

export function createBuildingSelection(): BuildingSelection {
    let current: string | null = null;

    const listeners = new Set<() => void>();

    return {
        get: () => current,
        set(id) {
            if (id === current) return;

            current = id;
            listeners.forEach((l) => l());
        },
        subscribe(listener) {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
    };
}

/** Selected building id (null when it no longer exists) and Delete/Backspace removal as one undo step. */
export function useBuildingSelectionKeys(
    selection: BuildingSelection,
    api: TerrainEditorApi,
    active: boolean
): string | null {
    const id = useSyncExternalStore(selection.subscribe, selection.get, selection.get);

    const exists = !!id && (api.scene.buildings ?? []).some((b) => b.id === id);

    const { scene, updateScene } = api;

    useEffect(() => {
        if (!active || !exists) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (isTyping(e.target) || (e.key !== 'Delete' && e.key !== 'Backspace')) return;

            e.preventDefault();
            updateScene({ buildings: (scene.buildings ?? []).filter((b) => b.id !== id) });
            selection.set(null);
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [active, exists, id, scene, updateScene, selection]);

    return exists ? id : null;
}
