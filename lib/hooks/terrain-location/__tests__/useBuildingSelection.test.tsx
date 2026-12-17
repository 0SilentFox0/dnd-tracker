// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { createBuildingSelection, useBuildingSelectionKeys } from '@/lib/hooks/terrain-location';

const b = (id: string) => ({ id, x: 1, y: 1, w: 1, h: 1, r: 0, shape: 'rect', roof: 'roof-slate' });

const press = (key: string) =>
    act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    });

describe('useBuildingSelectionKeys', () => {
    const api = (updateScene = vi.fn()) =>
        ({ scene: { buildings: [b('a'), b('b')] }, updateScene }) as unknown as TerrainEditorApi;

    it('removes the selected building on Delete as one undoable update', () => {
        const updateScene = vi.fn();

        const selection = createBuildingSelection();

        selection.set('a');
        renderHook(() => useBuildingSelectionKeys(selection, api(updateScene), true));

        press('Delete');

        expect(updateScene).toHaveBeenCalledTimes(1);
        expect(updateScene.mock.calls[0][0].buildings.map((x: { id: string }) => x.id)).toEqual(['b']);
        expect(updateScene.mock.calls[0][1]).toBeUndefined();
        expect(selection.get()).toBeNull();
    });

    it('also deletes on Backspace', () => {
        const updateScene = vi.fn();

        const selection = createBuildingSelection();

        selection.set('b');
        renderHook(() => useBuildingSelectionKeys(selection, api(updateScene), true));

        press('Backspace');

        expect(updateScene).toHaveBeenCalledTimes(1);
    });

    it('does nothing when inactive or nothing is selected', () => {
        const updateScene = vi.fn();

        const selection = createBuildingSelection();

        const first = renderHook(() => useBuildingSelectionKeys(selection, api(updateScene), true));

        press('Delete');
        first.unmount();

        selection.set('a');
        renderHook(() => useBuildingSelectionKeys(selection, api(updateScene), false));
        press('Delete');

        expect(updateScene).not.toHaveBeenCalled();
    });

    it('reports null for a selection that no longer exists', () => {
        const selection = createBuildingSelection();

        selection.set('gone');

        const { result } = renderHook(() => useBuildingSelectionKeys(selection, api(), true));

        expect(result.current).toBeNull();
    });
});
