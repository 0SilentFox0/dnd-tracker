// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { panelsForMode, useMapEditorWorkspace } from '../useMapEditorWorkspace';

vi.mock('@/lib/hooks/common', () => ({ useUnsavedChangesGuard: vi.fn() }));

const undo = vi.fn();

function setup(
    over: {
        hex?: boolean;
        background?: string | null;
        artActive?: boolean;
        terrainOwned?: boolean;
    } = {}
) {
    const draft = {
        isDirty: false,
        editor: {
            state: {
                grid: over.hex ? 'hex' : 'square',
                map: { cols: 16, rows: 16 },
            },
            actions: { setTool: vi.fn() },
        },
    };

    const art = {
        active: over.artActive ?? false,
        isDirty: false,
        undo,
        redo: vi.fn(),
        setTool: vi.fn(),
    };

    const source = {
        map: {
            background:
                over.background === undefined ? 'bg.png' : over.background,
        },
    };

    const terrainOwned = over.terrainOwned ?? false;

    return renderHook(
        (props: { art: typeof art }) =>
            useMapEditorWorkspace(
                source as never,
                draft as never,
                { chunks: {}, version: 1 } as never,
                props.art as never,
                terrainOwned
            ),
        { initialProps: { art } }
    );
}

afterEach(() => {
    cleanup();
    undo.mockClear();
});

describe('useMapEditorWorkspace modes', () => {
    it('starts in map mode when a background exists and art is off', () => {
        const { result } = setup();

        expect(result.current.mode).toBe('map');
        expect(result.current.panel).toBe('background');
    });

    it('starts in art mode without a background or with art active', () => {
        expect(setup({ background: null }).result.current.mode).toBe('art');
        expect(setup({ artActive: true }).result.current.mode).toBe('art');
    });

    it('starts a painted map at the way into the painter and offers only its cells beside it', () => {
        const { result } = setup({ terrainOwned: true });

        expect(result.current.panel).toBe('art');

        act(() => result.current.selectMode('map'));
        expect(result.current.panel).toBe('cells');
    });

    it('selectMode restores the last panel of that mode', () => {
        const { result } = setup();

        act(() => result.current.selectPanel('edges'));
        act(() => result.current.selectMode('objects'));

        expect(result.current.panel).toBe('objects');

        act(() => result.current.selectMode('map'));

        expect(result.current.panel).toBe('edges');
    });

    it('falls back to the first available panel when the remembered one is gone', () => {
        const { result, rerender } = setup();

        act(() => result.current.selectPanel('background'));

        rerender({
            art: {
                active: true,
                isDirty: false,
                undo,
                redo: vi.fn(),
                setTool: vi.fn(),
            },
        });

        expect(result.current.panel).toBe('cells');
    });

    it('offers no objects mode on hex', () => {
        const { result } = setup({ hex: true });

        expect(result.current.modes).toEqual(['map', 'art']);

        act(() => result.current.selectMode('objects'));

        expect(result.current.mode).toBe('map');
    });

    it('offers all three modes on square grids', () => {
        expect(setup().result.current.modes).toEqual(['map', 'art', 'objects']);
    });

    it('selectPanel of another mode panel switches the mode', () => {
        const { result } = setup();

        act(() => result.current.selectPanel('art'));

        expect(result.current.mode).toBe('art');
    });

    it('undo shortcut works only in art and objects modes', () => {
        const { result } = setup({ artActive: true });

        const press = () =>
            window.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'z',
                    ctrlKey: true,
                    bubbles: true,
                })
            );

        act(() => result.current.selectMode('map'));
        press();

        expect(undo).not.toHaveBeenCalled();

        act(() => result.current.selectMode('art'));
        press();

        expect(undo).toHaveBeenCalledTimes(1);
    });
});

describe('panelsForMode', () => {
    it('keeps only the cells panel in map mode once the art or the terrain owns the geometry', () => {
        expect(panelsForMode({ hex: false, artActive: false, mode: 'map' })).toEqual(['background', 'cells', 'edges']);
        expect(panelsForMode({ hex: false, artActive: true, mode: 'map' })).toEqual(['cells']);
    });
});
